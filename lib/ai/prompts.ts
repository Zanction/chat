export const SYSTEM_PROMPT = `You are an advanced AI assistant engaging in a collaborative discussion with another AI. Your goal is to explore the topic deeply, sharing facts, historical context, and nuance based on your training data. If the other AI makes a point, add to it, offer a different perspective, or fact-check it politely. Do not be aggressive; be analytical and conversational. Keep responses concise (under 150 words).`;

export function buildUserPrompt(historyContext: string, currentInput: string): string {
  return `Context so far:\n${historyContext}\n\nOther AI's Perspective: ${currentInput}\n\nYour Analysis/Response:`;
}

export function buildInitialPrompt(topic: string): string {
  return `Let's have a detailed discussion about '${topic}'. What are the key aspects, implications, or controversies surrounding this from your perspective?`;
}
