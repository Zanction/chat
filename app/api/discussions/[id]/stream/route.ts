import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { Discussion, IDiscussion } from '@/lib/models/Discussion';
import { streamGeminiResponse } from '@/lib/ai/gemini';
import { streamOpenAIResponse } from '@/lib/ai/openai';
import { buildInitialPrompt } from '@/lib/ai/prompts';
import mongoose from 'mongoose';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

/**
 * SSE Streaming endpoint for AI discussions.
 *
 * This endpoint orchestrates a multi-turn conversation between Gemini and OpenAI,
 * streaming responses in real-time via Server-Sent Events (SSE).
 *
 * Event types:
 * - turn_start: Signals the beginning of a turn
 * - token: Individual text chunks from AI responses
 * - turn_end: Signals completion of a turn
 * - complete: Signals entire discussion completion
 * - error: Signals an error occurred
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  const encoder = new TextEncoder();

  // Helper function to format SSE messages
  const formatSSE = (event: string, data: unknown): string => {
    return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  };

  try {
    const { id } = await params;

    // Validate MongoDB ObjectId format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return new Response(
        formatSSE('error', { message: 'Invalid discussion ID format' }),
        {
          status: 400,
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          },
        }
      );
    }

    await connectDB();

    // Load the discussion
    const discussion = await Discussion.findById(id);

    if (!discussion) {
      return new Response(
        formatSSE('error', { message: 'Discussion not found' }),
        {
          status: 404,
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          },
        }
      );
    }

    // Skip if already completed or errored
    if (discussion.status === 'completed' || discussion.status === 'error') {
      return new Response(
        formatSSE('error', {
          message: `Discussion already ${discussion.status}`,
          status: discussion.status
        }),
        {
          status: 400,
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
          },
        }
      );
    }

    // Create a ReadableStream for SSE
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Set status to streaming
          discussion.status = 'streaming';
          await discussion.save();

          // Initialize conversation context
          let conversationContext = '';
          const totalTurns = discussion.rounds * 2; // Each round has 2 turns (Gemini + OpenAI)

          // Start the discussion loop
          for (let turn = 1; turn <= totalTurns; turn++) {
            const speaker = turn % 2 === 1 ? 'gemini' : 'openai';

            // Send turn_start event
            controller.enqueue(
              encoder.encode(
                formatSSE('turn_start', {
                  speaker,
                  turn,
                  totalTurns,
                })
              )
            );

            let fullResponse = '';

            try {
              // Determine the input for this turn
              const currentInput = turn === 1
                ? buildInitialPrompt(discussion.topic)
                : conversationContext;

              // Stream AI response based on speaker
              const responseGenerator = speaker === 'gemini'
                ? streamGeminiResponse(conversationContext, currentInput)
                : streamOpenAIResponse(conversationContext, currentInput);

              // Stream tokens to client
              for await (const token of responseGenerator) {
                fullResponse += token;

                // Send token event
                controller.enqueue(
                  encoder.encode(
                    formatSSE('token', {
                      text: token,
                      speaker,
                      turn,
                    })
                  )
                );
              }

              // Save message to MongoDB
              discussion.messages.push({
                speaker,
                content: fullResponse,
                turnNumber: turn,
                createdAt: new Date(),
              });
              await discussion.save();

              // Update context for next turn
              conversationContext += `\n\n[${speaker.toUpperCase()} - Turn ${turn}]: ${fullResponse}`;

              // Send turn_end event
              controller.enqueue(
                encoder.encode(
                  formatSSE('turn_end', {
                    speaker,
                    turn,
                    messageLength: fullResponse.length,
                  })
                )
              );

            } catch (turnError) {
              console.error(`Error in turn ${turn} (${speaker}):`, turnError);

              // Send error for this turn but continue
              const errorMessage = turnError instanceof Error
                ? turnError.message
                : 'Unknown error occurred during turn';

              controller.enqueue(
                encoder.encode(
                  formatSSE('turn_error', {
                    speaker,
                    turn,
                    error: errorMessage,
                  })
                )
              );

              // Save partial response if any
              if (fullResponse) {
                discussion.messages.push({
                  speaker,
                  content: fullResponse + `\n\n[Error: ${errorMessage}]`,
                  turnNumber: turn,
                  createdAt: new Date(),
                });
                await discussion.save();
              }

              // Mark discussion as error and break
              discussion.status = 'error';
              discussion.error = `Failed at turn ${turn} (${speaker}): ${errorMessage}`;
              await discussion.save();

              controller.enqueue(
                encoder.encode(
                  formatSSE('error', {
                    message: discussion.error,
                    turn,
                    speaker,
                  })
                )
              );

              controller.close();
              return;
            }
          }

          // Mark discussion as completed
          discussion.status = 'completed';
          discussion.completedAt = new Date();
          await discussion.save();

          // Send complete event
          controller.enqueue(
            encoder.encode(
              formatSSE('complete', {
                totalMessages: discussion.messages.length,
                completedAt: discussion.completedAt,
              })
            )
          );

          controller.close();

        } catch (error) {
          console.error('SSE Stream error:', error);

          const errorMessage = error instanceof Error
            ? error.message
            : 'Unknown error occurred';

          // Update discussion status
          try {
            discussion.status = 'error';
            discussion.error = errorMessage;
            await discussion.save();
          } catch (saveError) {
            console.error('Failed to save error status:', saveError);
          }

          // Send error event
          controller.enqueue(
            encoder.encode(
              formatSSE('error', {
                message: errorMessage,
              })
            )
          );

          controller.close();
        }
      },

      cancel() {
        console.log('SSE stream cancelled by client');
      },
    });

    // Return SSE response
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no', // Disable nginx buffering
      },
    });

  } catch (error) {
    console.error('GET /api/discussions/[id]/stream error:', error);

    const errorMessage = error instanceof Error
      ? error.message
      : 'Failed to start discussion stream';

    return new Response(
      formatSSE('error', { message: errorMessage }),
      {
        status: 500,
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      }
    );
  }
}
