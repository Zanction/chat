import { GoogleGenerativeAI } from '@google/generative-ai';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompts';

// Validate API key at module initialization
if (!process.env.GOOGLE_API_KEY) {
  throw new Error(
    'GOOGLE_API_KEY environment variable is not set. ' +
    'Please set it in your .env file or environment variables.'
  );
}

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

/**
 * Streams a response from Google Gemini AI based on conversation history and current input.
 *
 * @param historyContext - The formatted conversation history for context
 * @param currentInput - The current user input/question
 * @yields Text chunks from the AI response as they arrive
 * @throws Error if the API call fails or streaming encounters an error
 *
 * @example
 * ```ts
 * for await (const chunk of streamGeminiResponse(history, "Hello!")) {
 *   process.stdout.write(chunk);
 * }
 * ```
 */
export async function* streamGeminiResponse(
  historyContext: string,
  currentInput: string
): AsyncGenerator<string> {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const prompt = `${SYSTEM_PROMPT}\n\n${buildUserPrompt(historyContext, currentInput)}`;

    const result = await model.generateContentStream(prompt);

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        yield text;
      }
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    yield `[Gemini Error]: ${errorMessage}`;
    throw error;
  }
}
