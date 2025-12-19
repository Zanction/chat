interface ChatBubbleProps {
  speaker: 'gemini' | 'openai'
  content: string
  turnNumber: number
  isStreaming?: boolean
}

export default function ChatBubble({
  speaker,
  content,
  turnNumber,
  isStreaming = false,
}: ChatBubbleProps) {
  const isGemini = speaker === 'gemini'

  return (
    <div
      className={`flex ${isGemini ? 'justify-start' : 'justify-end'} mb-4`}
    >
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
          isGemini
            ? 'bg-gemini-light border border-gemini/20 rounded-tl-sm'
            : 'bg-openai-light border border-openai/20 rounded-tr-sm'
        }`}
      >
        <div className="flex items-center gap-2 mb-1">
          <span
            className={`text-xs font-semibold uppercase tracking-wide ${
              isGemini ? 'text-gemini' : 'text-openai'
            }`}
          >
            {speaker}
          </span>
          <span className="text-xs text-text-muted">Turn {turnNumber}</span>
        </div>
        <p className={`text-text text-sm leading-relaxed whitespace-pre-wrap ${isStreaming ? 'streaming-cursor' : ''}`}>
          {content || (isStreaming ? '' : '...')}
        </p>
      </div>
    </div>
  )
}
