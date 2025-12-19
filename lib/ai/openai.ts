import OpenAI from 'openai';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompts';

// Validate API key at module initialization
if (!process.env.OPENAI_API_KEY) {
  throw new Error(
    'OPENAI_API_KEY environment variable is not set. ' +
    'Please set it in your .env file or environment variables.'
  );
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * Streams a response from OpenAI's GPT model based on conversation history and current input.
 *
 * @param historyContext - The formatted conversation history for context
 * @param currentInput - The current user input/question
 * @yields Text chunks from the AI response as they arrive
 * @throws Error if the API call fails or streaming encounters an error
 *
 * @example
 * ```ts
 * for await (const chunk of streamOpenAIResponse(history, "Hello!")) {
 *   process.stdout.write(chunk);
 * }
 * ```
 */
export async function* streamOpenAIResponse(
  historyContext: string,
  currentInput: string
): AsyncGenerator<string> {
  try {
    const stream = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildUserPrompt(historyContext, currentInput) },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    yield `[OpenAI Error]: ${errorMessage}`;
    throw error;
  }
}
