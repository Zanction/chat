'use client'

import { useActionState } from 'react'
import { createDiscussion, CreateDiscussionState } from '@/app/actions'

const initialState: CreateDiscussionState = {}

export default function NewDiscussionForm() {
  const [state, formAction, isPending] = useActionState(
    createDiscussion,
    initialState
  )

  return (
    <form action={formAction} className="bg-surface p-6 rounded-lg shadow-sm border border-border mb-8">
      <div className="mb-4">
        <label
          htmlFor="topic"
          className="block text-sm font-medium text-text mb-1"
        >
          Discussion Topic
        </label>
        <input
          type="text"
          id="topic"
          name="topic"
          maxLength={500}
          required
          disabled={isPending}
          className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-gemini disabled:bg-gray-100 disabled:cursor-not-allowed"
          placeholder="What should the AI models discuss?"
        />
      </div>

      <div className="mb-4">
        <label
          htmlFor="rounds"
          className="block text-sm font-medium text-text mb-1"
        >
          Number of Rounds
        </label>
        <select
          id="rounds"
          name="rounds"
          defaultValue={3}
          disabled={isPending}
          className="w-full px-3 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-gemini disabled:bg-gray-100 disabled:cursor-not-allowed"
        >
          {Array.from({ length: 10 }, (_, i) => i + 1).map((num) => (
            <option key={num} value={num}>
              {num} {num === 1 ? 'round' : 'rounds'} ({num * 2} messages)
            </option>
          ))}
        </select>
      </div>

      {state.error && (
        <div className="mb-4 p-3 bg-error-light border border-error rounded-lg text-error text-sm">
          {state.error}
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="w-full px-4 py-2 bg-gemini text-white rounded-lg font-medium hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
      >
        {isPending ? 'Creating Discussion...' : 'Start Discussion'}
      </button>
    </form>
  )
}
