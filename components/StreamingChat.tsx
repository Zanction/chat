'use client';

import React, { useEffect, useRef, useState } from 'react';
import ChatBubble from './ChatBubble';

interface Message {
  _id: string;
  speaker: 'gemini' | 'openai';
  content: string;
  turnNumber: number;
}

interface StreamingChatProps {
  discussionId: string;
  initialMessages: Message[];
  initialStatus: string;
}

export default function StreamingChat({ discussionId, initialMessages, initialStatus }: StreamingChatProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [streamingMessage, setStreamingMessage] = useState<{ speaker: 'gemini' | 'openai'; content: string; turnNumber: number } | null>(null);
  const [status, setStatus] = useState(initialStatus);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingMessage]);

  useEffect(() => {
    if (status === 'complete' || status === 'error') {
      return;
    }

    const eventSource = new EventSource(`/api/discussions/${discussionId}/stream`);
    eventSourceRef.current = eventSource;

    eventSource.addEventListener('turn_start', (e) => {
      const data = JSON.parse(e.data);
      setStreamingMessage({ speaker: data.speaker, content: '', turnNumber: data.turnNumber });
    });

    eventSource.addEventListener('token', (e) => {
      const data = JSON.parse(e.data);
      setStreamingMessage((prev) =>
        prev ? { ...prev, content: prev.content + data.token } : null
      );
    });

    eventSource.addEventListener('turn_end', (e) => {
      const data = JSON.parse(e.data);
      setMessages((prev) => [...prev, {
        _id: data.message._id,
        speaker: data.message.speaker,
        content: data.message.content,
        turnNumber: data.message.turnNumber,
      }]);
      setStreamingMessage(null);
    });

    eventSource.addEventListener('complete', () => {
      setStatus('complete');
      eventSource.close();
    });

    eventSource.addEventListener('error', (e) => {
      setStatus('error');
      eventSource.close();
    });

    eventSource.onerror = () => {
      setStatus('error');
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [discussionId, status]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4">
        {messages.map((msg) => (
          <ChatBubble
            key={msg._id}
            speaker={msg.speaker}
            content={msg.content}
            turnNumber={msg.turnNumber}
          />
        ))}
        {streamingMessage && (
          <ChatBubble
            speaker={streamingMessage.speaker}
            content={streamingMessage.content}
            turnNumber={streamingMessage.turnNumber}
            isStreaming
          />
        )}
        <div ref={messagesEndRef} />
      </div>
      {status === 'complete' && (
        <div className="px-4 py-3 bg-green-100 text-green-800 text-center font-medium">
          Discussion Complete
        </div>
      )}
      {status === 'error' && (
        <div className="px-4 py-3 bg-red-100 text-red-800 text-center font-medium">
          An error occurred
        </div>
      )}
    </div>
  );
}
