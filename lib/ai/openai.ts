import OpenAI from 'openai';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompts';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

export async function* streamOpenAIResponse(
  historyContext: string,
  currentInput: string
): AsyncGenerator<string> {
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
}
