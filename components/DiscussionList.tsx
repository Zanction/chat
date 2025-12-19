import Link from 'next/link'

interface Discussion {
  _id: string
  topic: string
  rounds: number
  status: string
  messageCount: number
  createdAt: string
}

interface DiscussionListProps {
  discussions: Discussion[]
}

export default function DiscussionList({ discussions }: DiscussionListProps) {
  if (discussions.length === 0) {
    return (
      <div className="text-center py-12 text-text-muted">
        No discussions yet. Start one above!
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold text-text mb-4">Recent Discussions</h2>
      {discussions.map((d) => (
        <Link
          key={d._id}
          href={`/discussions/${d._id}`}
          className="block p-4 bg-surface border border-border rounded-lg hover:border-gemini/50 transition-colors"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-text truncate">{d.topic}</h3>
              <p className="text-sm text-text-muted mt-1">
                {d.rounds} rounds • {d.messageCount} messages
              </p>
            </div>
            <StatusBadge status={d.status} />
          </div>
        </Link>
      ))}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: 'bg-gray-100 text-gray-600',
    in_progress: 'bg-gemini-light text-gemini',
    complete: 'bg-success-light text-success',
    error: 'bg-error-light text-error',
  }

  const labels: Record<string, string> = {
    pending: 'Pending',
    in_progress: 'In Progress',
    complete: 'Complete',
    error: 'Error',
  }

  return (
    <span className={`px-2 py-1 text-xs font-medium rounded-full ${styles[status] || styles.pending}`}>
      {labels[status] || status}
    </span>
  )
}
