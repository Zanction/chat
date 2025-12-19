'use server'

import { redirect } from 'next/navigation'
import { connectDB } from '@/lib/db'
import { Discussion } from '@/lib/models/Discussion'
import { revalidatePath } from 'next/cache'

export interface CreateDiscussionState {
  error?: string
  discussionId?: string
}

export async function createDiscussion(
  prevState: CreateDiscussionState,
  formData: FormData
): Promise<CreateDiscussionState> {
  const topic = formData.get('topic') as string
  const rounds = Number(formData.get('rounds')) || 3

  // Validation
  if (!topic?.trim()) {
    return { error: 'Topic is required' }
  }

  if (topic.length > 500) {
    return { error: 'Topic must be 500 characters or less' }
  }

  if (rounds < 1 || rounds > 10) {
    return { error: 'Rounds must be between 1 and 10' }
  }

  let discussionId: string

  try {
    await connectDB()

    const discussion = await Discussion.create({
      topic: topic.trim(),
      rounds,
      status: 'pending',
      messages: [],
    })

    discussionId = discussion._id.toString()
  } catch (error) {
    console.error('Failed to create discussion:', error)
    return { error: 'Failed to create discussion. Please try again.' }
  }

  revalidatePath('/')
  redirect(`/discussions/${discussionId}`)
}

export async function saveCompletedDiscussion(
  discussionId: string,
  messages: Array<{
    speaker: 'gemini' | 'openai'
    content: string
    turnNumber: number
  }>
): Promise<{ success: boolean; error?: string }> {
  try {
    await connectDB()

    await Discussion.findByIdAndUpdate(discussionId, {
      status: 'completed',
      messages: messages.map((m) => ({
        ...m,
        createdAt: new Date(),
      })),
      completedAt: new Date(),
    })

    revalidatePath('/')
    revalidatePath(`/discussions/${discussionId}`)

    return { success: true }
  } catch (error) {
    console.error('Failed to save discussion:', error)
    return { success: false, error: 'Failed to save discussion' }
  }
}

export async function markDiscussionError(
  discussionId: string,
  errorMessage: string
): Promise<void> {
  try {
    await connectDB()

    await Discussion.findByIdAndUpdate(discussionId, {
      status: 'error',
      error: errorMessage,
    })

    revalidatePath('/')
    revalidatePath(`/discussions/${discussionId}`)
  } catch (error) {
    console.error('Failed to mark discussion error:', error)
  }
}
