'use client';

import React from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from '@/lib/utils';

interface Discussion {
  _id: string;
  topic: string;
  status: 'pending' | 'in_progress' | 'complete' | 'error';
  createdAt: string;
}

interface DiscussionListProps {
  discussions: Discussion[];
}

export default function DiscussionList({ discussions }: DiscussionListProps) {
  const getStatusColor = (status: Discussion['status']) => {
    switch (status) {
      case 'pending':
        return 'bg-gray-400';
      case 'in_progress':
        return 'bg-blue-500';
      case 'complete':
        return 'bg-green-500';
      case 'error':
        return 'bg-red-500';
      default:
        return 'bg-gray-400';
    }
  };

  const getStatusLabel = (status: Discussion['status']) => {
    switch (status) {
      case 'pending':
        return 'Pending';
      case 'in_progress':
        return 'In Progress';
      case 'complete':
        return 'Complete';
      case 'error':
        return 'Error';
      default:
        return status;
    }
  };

  if (discussions.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        No discussions yet. Create your first discussion to get started!
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {discussions.map((discussion) => (
        <Link
          key={discussion._id}
          href={`/discussions/${discussion._id}`}
          className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h3 className="font-medium text-gray-900 mb-1">{discussion.topic}</h3>
              <p className="text-sm text-gray-500">
                {formatDistanceToNow(new Date(discussion.createdAt))}
              </p>
            </div>
            <div className="flex items-center gap-2 ml-4">
              <div className={`w-2 h-2 rounded-full ${getStatusColor(discussion.status)}`} />
              <span className="text-sm text-gray-600">{getStatusLabel(discussion.status)}</span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
