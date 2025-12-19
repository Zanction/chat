import { GoogleGenerativeAI } from '@google/generative-ai';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompts';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!);

export async function* streamGeminiResponse(
  historyContext: string,
  currentInput: string
): AsyncGenerator<string> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

  const prompt = `${SYSTEM_PROMPT}\n\n${buildUserPrompt(historyContext, currentInput)}`;

  const result = await model.generateContentStream(prompt);

  for await (const chunk of result.stream) {
    const text = chunk.text();
    if (text) {
      yield text;
    }
  }
}
