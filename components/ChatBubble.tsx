'use client';

import React from 'react';

interface ChatBubbleProps {
  speaker: 'gemini' | 'openai';
  content: string;
  turnNumber: number;
  isStreaming?: boolean;
}

export default function ChatBubble({ speaker, content, turnNumber, isStreaming = false }: ChatBubbleProps) {
  const isGemini = speaker === 'gemini';

  return (
    <div className={`flex ${isGemini ? 'justify-start' : 'justify-end'} mb-4`}>
      <div className={`max-w-[80%] ${isGemini ? 'mr-auto' : 'ml-auto'}`}>
        <div className="text-xs font-medium mb-1 px-1">
          {isGemini ? '🔷 Gemini' : '🟢 OpenAI'} • Turn {turnNumber}
        </div>
        <div
          className={`px-4 py-3 rounded-lg ${
            isGemini
              ? 'bg-blue-500 text-white rounded-bl-none'
              : 'bg-green-500 text-white rounded-br-none'
          }`}
        >
          <div className="whitespace-pre-wrap">{content}</div>
          {isStreaming && (
            <span className="inline-block w-2 h-4 ml-1 bg-white animate-pulse" />
          )}
        </div>
      </div>
    </div>
  );
}
