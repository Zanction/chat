import { connectDB } from '@/lib/db';
import { Discussion } from '@/lib/models/Discussion';
import StreamingChat from '@/components/StreamingChat';
import { notFound } from 'next/navigation';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function DiscussionPage({ params }: PageProps) {
  const { id } = await params;

  await connectDB();

  const discussion = await Discussion.findById(id).lean();

  if (!discussion) {
    notFound();
  }

  // Convert to plain objects with string IDs and ISO dates
  const initialMessages = discussion.messages.map((m, index) => ({
    _id: `${id}-${index}`,
    speaker: m.speaker,
    content: m.content,
    turnNumber: m.turnNumber,
    createdAt: m.createdAt.toISOString(),
  }));

  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-800',
    streaming: 'bg-blue-100 text-blue-800',
    completed: 'bg-green-100 text-green-800',
    error: 'bg-red-100 text-red-800',
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <header className="mb-8">
          <Link
            href="/"
            className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
          >
            ← Back to discussions
          </Link>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {discussion.topic}
              </h1>
              <p className="text-gray-600">
                {discussion.rounds} round{discussion.rounds !== 1 ? 's' : ''} • Started{' '}
                {new Date(discussion.createdAt).toLocaleString()}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                statusColors[discussion.status as keyof typeof statusColors]
              }`}
            >
              {discussion.status}
            </span>
          </div>
        </header>

        <StreamingChat
          discussionId={id}
          initialMessages={initialMessages}
          initialStatus={discussion.status}
        />
      </div>
    </div>
  );
}
