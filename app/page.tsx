import { connectDB } from '@/lib/db'
import { Discussion } from '@/lib/models/Discussion'
import NewDiscussionForm from '@/components/NewDiscussionForm'
import DiscussionList from '@/components/DiscussionList'

export const dynamic = 'force-dynamic'

export default async function Home() {
  await connectDB()

  const discussions = await Discussion.find()
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()

  const plainDiscussions = discussions.map((d) => ({
    _id: d._id.toString(),
    topic: d.topic,
    rounds: d.rounds,
    status: d.status === 'streaming' ? 'in_progress' : d.status === 'completed' ? 'complete' : d.status,
    messageCount: d.messages.length,
    createdAt: d.createdAt.toISOString(),
  }))

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-text mb-2">
            AI Discussion Platform
          </h1>
          <p className="text-text-muted">
            Watch Gemini and OpenAI discuss any topic in real-time
          </p>
        </header>

        <NewDiscussionForm />

        <DiscussionList discussions={plainDiscussions} />
      </div>
    </div>
  )
}
