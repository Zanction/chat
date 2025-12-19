'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import ChatBubble from './ChatBubble'

interface Message {
  speaker: 'gemini' | 'openai'
  content: string
  turnNumber: number
}

interface Summary {
  speaker: 'gemini' | 'openai'
  content: string
}

interface DiscussionChatProps {
  discussionId: string
  topic: string
  initialMessages?: Message[]
  initialSummaries?: Summary[]
  initialStatus?: string
}

export default function DiscussionChat({
  discussionId,
  topic,
  initialMessages = [],
  initialSummaries = [],
  initialStatus = 'pending',
}: DiscussionChatProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [streaming, setStreaming] = useState<{
    speaker: 'gemini' | 'openai'
    content: string
    turnNumber: number
  } | null>(null)
  const [summaries, setSummaries] = useState<Summary[]>(initialSummaries)
  const [streamingSummary, setStreamingSummary] = useState<{
    speaker: 'gemini' | 'openai'
    content: string
  } | null>(null)
  const [status, setStatus] = useState<'idle' | 'streaming' | 'summarizing' | 'complete' | 'error'>(
    initialStatus === 'completed' ? 'complete' : 'idle'
  )
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState({ current: 0, total: 0 })
  const scrollRef = useRef<HTMLDivElement>(null)
  const hasStarted = useRef(false)

  const scrollToBottom = useCallback(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, streaming, summaries, streamingSummary, scrollToBottom])

  const startDiscussion = useCallback(async () => {
    if (hasStarted.current || status === 'complete') return
    hasStarted.current = true

    setStatus('streaming')

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ discussionId }),
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || 'Failed to start discussion')
      }

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue

          try {
            const data = JSON.parse(line.slice(6))

            switch (data.type) {
              case 'turn_start':
                setStreaming({
                  speaker: data.speaker,
                  content: '',
                  turnNumber: data.turn,
                })
                setProgress({ current: data.turn, total: data.totalTurns })
                break

              case 'token':
                setStreaming((prev) =>
                  prev ? { ...prev, content: prev.content + data.text } : null
                )
                break

              case 'turn_end':
                setMessages((prev) => [
                  ...prev,
                  {
                    speaker: data.speaker,
                    content: data.content,
                    turnNumber: data.turn,
                  },
                ])
                setStreaming(null)
                break

              case 'summaries_start':
                setStatus('summarizing')
                break

              case 'summary_start':
                setStreamingSummary({
                  speaker: data.speaker,
                  content: '',
                })
                break

              case 'summary_token':
                setStreamingSummary((prev) =>
                  prev ? { ...prev, content: prev.content + data.text } : null
                )
                break

              case 'summary_end':
                setSummaries((prev) => [
                  ...prev,
                  {
                    speaker: data.speaker,
                    content: data.content,
                  },
                ])
                setStreamingSummary(null)
                break

              case 'complete':
                setStatus('complete')
                break

              case 'error':
                setStatus('error')
                setError(data.message)
                break
            }
          } catch (parseError) {
            console.error('Failed to parse SSE data:', parseError)
          }
        }
      }
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }, [discussionId, status])

  useEffect(() => {
    if (initialStatus !== 'completed') {
      startDiscussion()
    }
  }, [startDiscussion, initialStatus])

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <header className="p-4 bg-surface border-b border-border">
        <h1 className="font-semibold text-text text-lg">{topic}</h1>
        {status === 'streaming' && progress.total > 0 && (
          <p className="text-sm text-text-muted mt-1">
            Turn {progress.current} of {progress.total}
          </p>
        )}
        {status === 'summarizing' && (
          <p className="text-sm text-text-muted mt-1">
            Generating summaries...
          </p>
        )}
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 && status === 'idle' && (
          <div className="text-center text-text-muted py-8">
            Starting discussion...
          </div>
        )}

        {messages.map((msg, i) => (
          <ChatBubble key={i} {...msg} />
        ))}

        {streaming && (
          <ChatBubble
            speaker={streaming.speaker}
            content={streaming.content}
            turnNumber={streaming.turnNumber}
            isStreaming
          />
        )}

        {/* Summaries Section */}
        {(summaries.length > 0 || streamingSummary) && (
          <div className="mt-8 pt-6 border-t border-border">
            <h2 className="text-sm font-semibold text-text-muted uppercase tracking-wide mb-4">
              Summaries
            </h2>
            <div className="space-y-4">
              {summaries.map((summary, i) => (
                <SummaryCard key={i} speaker={summary.speaker} content={summary.content} />
              ))}
              {streamingSummary && (
                <SummaryCard
                  speaker={streamingSummary.speaker}
                  content={streamingSummary.content}
                  isStreaming
                />
              )}
            </div>
          </div>
        )}

        <div ref={scrollRef} />
      </div>

      {/* Status Bar */}
      {status === 'complete' && (
        <div className="p-3 bg-success-light text-success text-center text-sm font-medium border-t border-success/20">
          Discussion Complete - {messages.length} messages
        </div>
      )}

      {status === 'error' && (
        <div className="p-3 bg-error-light text-error text-center text-sm font-medium border-t border-error/20">
          Error: {error || 'Something went wrong'}
        </div>
      )}
    </div>
  )
}

function SummaryCard({
  speaker,
  content,
  isStreaming = false,
}: {
  speaker: 'gemini' | 'openai'
  content: string
  isStreaming?: boolean
}) {
  const isGemini = speaker === 'gemini'

  return (
    <div
      className={`p-4 rounded-lg border ${
        isGemini
          ? 'bg-gemini-light/50 border-gemini/20'
          : 'bg-openai-light/50 border-openai/20'
      }`}
    >
      <div className="flex items-center gap-2 mb-2">
        <span
          className={`text-xs font-semibold uppercase tracking-wide ${
            isGemini ? 'text-gemini' : 'text-openai'
          }`}
        >
          {speaker}'s Summary
        </span>
      </div>
      <p className={`text-text text-sm leading-relaxed ${isStreaming ? 'streaming-cursor' : ''}`}>
        {content || (isStreaming ? '' : '...')}
      </p>
    </div>
  )
}
