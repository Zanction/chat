import { connectDB } from '@/lib/db';
import { Discussion } from '@/lib/models/Discussion';
import NewDiscussionForm from '@/components/NewDiscussionForm';
import DiscussionList from '@/components/DiscussionList';

export const dynamic = 'force-dynamic';

export default async function Home() {
  await connectDB();

  const discussions = await Discussion.find()
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  // Convert to plain JSON with string IDs and ISO dates
  const plainDiscussions = discussions.map((d) => {
    // Map status values to match DiscussionList expectations
    let status: 'pending' | 'in_progress' | 'complete' | 'error';
    if (d.status === 'streaming') {
      status = 'in_progress';
    } else if (d.status === 'completed') {
      status = 'complete';
    } else {
      status = d.status as 'pending' | 'error';
    }

    return {
      _id: d._id.toString(),
      topic: d.topic,
      rounds: d.rounds,
      status,
      messages: d.messages.map((m) => ({
        speaker: m.speaker,
        content: m.content,
        turnNumber: m.turnNumber,
        createdAt: m.createdAt.toISOString(),
      })),
      createdAt: d.createdAt.toISOString(),
      completedAt: d.completedAt ? d.completedAt.toISOString() : null,
      error: d.error,
    };
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            AI Discussion Platform
          </h1>
          <p className="text-gray-600">
            Watch Gemini and OpenAI discuss any topic in real-time
          </p>
        </header>

        <NewDiscussionForm />

        <DiscussionList discussions={plainDiscussions} />
      </div>
    </div>
  );
}
