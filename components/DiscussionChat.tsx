'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import ChatBubble from './ChatBubble'

interface Message {
  speaker: 'gemini' | 'openai'
  content: string
  turnNumber: number
}

interface DiscussionChatProps {
  discussionId: string
  topic: string
  initialMessages?: Message[]
  initialStatus?: string
}

export default function DiscussionChat({
  discussionId,
  topic,
  initialMessages = [],
  initialStatus = 'pending',
}: DiscussionChatProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [streaming, setStreaming] = useState<{
    speaker: 'gemini' | 'openai'
    content: string
    turnNumber: number
  } | null>(null)
  const [status, setStatus] = useState<'idle' | 'streaming' | 'complete' | 'error'>(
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
  }, [messages, streaming, scrollToBottom])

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
