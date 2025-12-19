import { connectDB } from '@/lib/db'
import { Discussion } from '@/lib/models/Discussion'
import { notFound } from 'next/navigation'
import DiscussionChat from '@/components/DiscussionChat'
import Link from 'next/link'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function DiscussionPage({ params }: PageProps) {
  const { id } = await params

  await connectDB()
  const discussion = await Discussion.findById(id).lean()

  if (!discussion) {
    notFound()
  }

  const plainMessages = discussion.messages.map((m) => ({
    speaker: m.speaker as 'gemini' | 'openai',
    content: m.content,
    turnNumber: m.turnNumber,
  }))

  const plainSummaries = discussion.summaries?.map((s) => ({
    speaker: s.speaker as 'gemini' | 'openai',
    content: s.content,
  })) || []

  return (
    <div className="h-screen flex flex-col">
      <nav className="p-4 bg-surface border-b border-border flex items-center gap-4">
        <Link
          href="/"
          className="text-gemini hover:underline text-sm font-medium"
        >
          ← Back to Discussions
        </Link>
      </nav>
      <div className="flex-1 overflow-hidden">
        <DiscussionChat
          discussionId={id}
          topic={discussion.topic}
          initialMessages={plainMessages}
          initialSummaries={plainSummaries}
          initialStatus={discussion.status}
        />
      </div>
    </div>
  )
}
