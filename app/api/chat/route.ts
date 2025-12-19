import { streamText } from 'ai'
import { openai } from '@ai-sdk/openai'
import { google } from '@ai-sdk/google'
import { connectDB } from '@/lib/db'
import { Discussion } from '@/lib/models/Discussion'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // 5 minutes for long discussions

const SYSTEM_PROMPT = `You are an advanced AI assistant engaging in a collaborative discussion with another AI.
Your goal is to explore the topic deeply, sharing facts, historical context, and nuance.
If the other AI makes a point, add to it, offer a different perspective, or fact-check it politely.
Be analytical and conversational, not aggressive. Keep responses concise (under 150 words).`

const SUMMARY_PROMPT = `You just participated in a discussion with another AI.
Provide a brief summary (2-3 sentences) of the key points discussed and your main takeaway.
Be reflective and insightful. Don't just list points - synthesize what was learned.`

export async function POST(req: Request) {
  const encoder = new TextEncoder()

  try {
    const { discussionId } = await req.json()

    if (!discussionId) {
      return new Response(
        JSON.stringify({ error: 'discussionId is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    await connectDB()
    const discussion = await Discussion.findById(discussionId)

    if (!discussion) {
      return new Response(
        JSON.stringify({ error: 'Discussion not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    }

    if (discussion.status === 'completed') {
      return new Response(
        JSON.stringify({ error: 'Discussion already completed' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Update status to streaming
    discussion.status = 'streaming'
    await discussion.save()

    const totalTurns = discussion.rounds * 2
    const collectedMessages: Array<{
      speaker: 'gemini' | 'openai'
      content: string
      turnNumber: number
    }> = []

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let context = `Topic for discussion: "${discussion.topic}"\n\nBegin the discussion by exploring key aspects of this topic.`

          for (let turn = 1; turn <= totalTurns; turn++) {
            const isGemini = turn % 2 === 1
            const speaker = isGemini ? 'gemini' : 'openai'

            // Send turn_start event
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'turn_start', speaker, turn, totalTurns })}\n\n`
              )
            )

            // Select model
            const model = isGemini
              ? google('gemini-2.0-flash-exp')
              : openai('gpt-4o-mini')

            // Stream response
            const { textStream } = streamText({
              model,
              system: SYSTEM_PROMPT,
              prompt: context,
            })

            let fullResponse = ''

            for await (const chunk of textStream) {
              fullResponse += chunk
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ type: 'token', text: chunk, speaker, turn })}\n\n`
                )
              )
            }

            // Store message
            collectedMessages.push({
              speaker,
              content: fullResponse,
              turnNumber: turn,
            })

            // Update context for next turn
            context += `\n\n[${speaker.toUpperCase()} - Turn ${turn}]: ${fullResponse}`

            // Send turn_end event
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'turn_end', speaker, turn, content: fullResponse })}\n\n`
              )
            )
          }

          // Generate summaries from both AIs
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'summaries_start' })}\n\n`
            )
          )

          const summaryContext = `Topic: "${discussion.topic}"\n\nDiscussion transcript:\n${collectedMessages.map(m => `[${m.speaker.toUpperCase()}]: ${m.content}`).join('\n\n')}`

          const collectedSummaries: Array<{ speaker: 'gemini' | 'openai'; content: string }> = []

          // Generate Gemini summary
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'summary_start', speaker: 'gemini' })}\n\n`
            )
          )

          const { textStream: geminiSummaryStream } = streamText({
            model: google('gemini-2.0-flash-exp'),
            system: SUMMARY_PROMPT,
            prompt: summaryContext,
          })

          let geminiSummary = ''
          for await (const chunk of geminiSummaryStream) {
            geminiSummary += chunk
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'summary_token', text: chunk, speaker: 'gemini' })}\n\n`
              )
            )
          }

          collectedSummaries.push({ speaker: 'gemini', content: geminiSummary })
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'summary_end', speaker: 'gemini', content: geminiSummary })}\n\n`
            )
          )

          // Generate OpenAI summary
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'summary_start', speaker: 'openai' })}\n\n`
            )
          )

          const { textStream: openaiSummaryStream } = streamText({
            model: openai('gpt-4o-mini'),
            system: SUMMARY_PROMPT,
            prompt: summaryContext,
          })

          let openaiSummary = ''
          for await (const chunk of openaiSummaryStream) {
            openaiSummary += chunk
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'summary_token', text: chunk, speaker: 'openai' })}\n\n`
              )
            )
          }

          collectedSummaries.push({ speaker: 'openai', content: openaiSummary })
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'summary_end', speaker: 'openai', content: openaiSummary })}\n\n`
            )
          )

          // Persist to MongoDB
          discussion.messages = collectedMessages.map((m) => ({
            ...m,
            createdAt: new Date(),
          }))
          discussion.summaries = collectedSummaries
          discussion.status = 'completed'
          discussion.completedAt = new Date()
          await discussion.save()

          // Send complete event
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'complete', messageCount: collectedMessages.length, summaryCount: collectedSummaries.length })}\n\n`
            )
          )

          controller.close()
        } catch (error) {
          console.error('Streaming error:', error)

          const errorMessage = error instanceof Error ? error.message : 'Unknown error'

          // Update discussion status
          discussion.status = 'error'
          discussion.error = errorMessage
          await discussion.save()

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'error', message: errorMessage })}\n\n`
            )
          )
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch (error) {
    console.error('POST /api/chat error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to start discussion' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
