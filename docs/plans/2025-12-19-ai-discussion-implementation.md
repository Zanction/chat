# AI Discussion Generator Refactor - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Refactor the AI Discussion Generator to Next.js 16, React 19, Tailwind v4, and Vercel AI SDK patterns.

**Architecture:** Server Actions replace API routes for mutations. Vercel AI SDK handles streaming orchestration between Gemini and OpenAI. Stream-then-persist pattern saves completed discussions to MongoDB.

**Tech Stack:** Next.js 16.1, React 19.2, Tailwind CSS 4.0, Mongoose 9.0, Vercel AI SDK (ai, @ai-sdk/openai, @ai-sdk/google)

---

## Task 1: Install Vercel AI SDK Dependencies

**Files:**
- Modify: `package.json`

**Step 1: Install AI SDK packages**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion && npm install ai @ai-sdk/openai @ai-sdk/google
```

Expected: Packages added to dependencies, no errors.

**Step 2: Verify installation**

Run:
```bash
cat package.json | grep -A5 '"ai"'
```

Expected: See `"ai"`, `"@ai-sdk/openai"`, `"@ai-sdk/google"` in dependencies.

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "deps: add Vercel AI SDK packages"
```

---

## Task 2: Update Tailwind v4 Configuration

**Files:**
- Modify: `app/globals.css`

**Step 1: Replace globals.css with Tailwind v4 format**

Replace entire file with:

```css
@import "tailwindcss";

@theme {
  /* AI Speaker Colors */
  --color-gemini: #4285f4;
  --color-gemini-light: #e8f0fe;
  --color-openai: #10a37f;
  --color-openai-light: #d1fae5;

  /* Neutral Scale */
  --color-surface: #ffffff;
  --color-background: #f9fafb;
  --color-border: #e5e7eb;
  --color-text: #111827;
  --color-text-muted: #6b7280;

  /* Semantic Colors */
  --color-error: #dc2626;
  --color-error-light: #fee2e2;
  --color-success: #16a34a;
  --color-success-light: #dcfce7;
}

/* Streaming cursor animation */
@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.streaming-cursor::after {
  content: '▋';
  animation: blink 1s step-end infinite;
  color: var(--color-text-muted);
}

/* Base styles */
body {
  font-family: system-ui, -apple-system, sans-serif;
  background: var(--color-background);
  color: var(--color-text);
}
```

**Step 2: Verify dev server starts**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion && npm run dev &
sleep 5
curl -s http://localhost:3000 | head -20
pkill -f "next dev"
```

Expected: HTML output, no Tailwind errors.

**Step 3: Commit**

```bash
git add app/globals.css
git commit -m "style: update to Tailwind v4 @import and @theme syntax"
```

---

## Task 3: Update Environment Variables

**Files:**
- Modify: `.env.local`
- Modify: `.env.example`

**Step 1: Update .env.local with AI SDK variable names**

Add/update these variables:

```bash
cat >> /home/purge-developer/dev/python-scripts/ai-discussion/.env.local << 'EOF'

# Vercel AI SDK uses this name for Google
GOOGLE_GENERATIVE_AI_API_KEY=${GOOGLE_API_KEY:-your-google-key}

# Access code for simple auth
ACCESS_CODE=your-secret-access-code
EOF
```

**Step 2: Update .env.example**

Replace with:

```
MONGODB_URI=mongodb://localhost:27017/ai-discussion
OPENAI_API_KEY=sk-...
GOOGLE_GENERATIVE_AI_API_KEY=...
ACCESS_CODE=your-secret-code
```

**Step 3: Commit .env.example only**

```bash
git add .env.example
git commit -m "config: update env example for AI SDK and ACCESS_CODE"
```

---

## Task 4: Create Server Actions

**Files:**
- Create: `app/actions.ts`

**Step 1: Create actions.ts with createDiscussion**

Create file:

```ts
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

  try {
    await connectDB()

    const discussion = await Discussion.create({
      topic: topic.trim(),
      rounds,
      status: 'pending',
      messages: [],
    })

    revalidatePath('/')
    redirect(`/discussions/${discussion._id}`)
  } catch (error) {
    console.error('Failed to create discussion:', error)
    return { error: 'Failed to create discussion. Please try again.' }
  }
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
```

**Step 2: Verify TypeScript compiles**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion && npx tsc --noEmit 2>&1 | head -20
```

Expected: No errors related to actions.ts.

**Step 3: Commit**

```bash
git add app/actions.ts
git commit -m "feat: add Server Actions for discussion CRUD"
```

---

## Task 5: Refactor NewDiscussionForm to React 19 Patterns

**Files:**
- Modify: `components/NewDiscussionForm.tsx`

**Step 1: Rewrite with useActionState**

Replace entire file:

```tsx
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
```

**Step 2: Verify no TypeScript errors**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion && npx tsc --noEmit 2>&1 | grep -i "NewDiscussionForm" || echo "No errors"
```

Expected: "No errors"

**Step 3: Commit**

```bash
git add components/NewDiscussionForm.tsx
git commit -m "refactor: NewDiscussionForm to useActionState (React 19)"
```

---

## Task 6: Create AI Orchestration Endpoint

**Files:**
- Create: `app/api/chat/route.ts`

**Step 1: Create the streaming endpoint**

```ts
import { streamText } from 'ai'
import { openai } from '@ai-sdk/openai'
import { google } from '@ai-sdk/google'
import { connectDB } from '@/lib/db'
import { Discussion } from '@/lib/models/Discussion'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // 5 minutes for long discussions

const SYSTEM_PROMPT = `You are an advanced AI assistant engaging in a collaborative discussion with another AI.
Your goal is to explore the topic deeply, sharing facts, historical context, and nuance.
If the other AI makes a point, add to it, offer a different perspective, or fact-check it politely.
Be analytical and conversational, not aggressive. Keep responses concise (under 150 words).`

export async function POST(req: Request) {
  const encoder = new TextEncoder()

  try {
    const { discussionId } = await req.json()

    if (!discussionId) {
      return new Response(
        JSON.stringify({ error: 'discussionId is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    await connectDB()
    const discussion = await Discussion.findById(discussionId)

    if (!discussion) {
      return new Response(
        JSON.stringify({ error: 'Discussion not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    }

    if (discussion.status === 'completed') {
      return new Response(
        JSON.stringify({ error: 'Discussion already completed' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Update status to streaming
    discussion.status = 'streaming'
    await discussion.save()

    const totalTurns = discussion.rounds * 2
    const collectedMessages: Array<{
      speaker: 'gemini' | 'openai'
      content: string
      turnNumber: number
    }> = []

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let context = `Topic for discussion: "${discussion.topic}"\n\nBegin the discussion by exploring key aspects of this topic.`

          for (let turn = 1; turn <= totalTurns; turn++) {
            const isGemini = turn % 2 === 1
            const speaker = isGemini ? 'gemini' : 'openai'

            // Send turn_start event
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'turn_start', speaker, turn, totalTurns })}\n\n`
              )
            )

            // Select model
            const model = isGemini
              ? google('gemini-2.0-flash-exp')
              : openai('gpt-4o-mini')

            // Stream response
            const { textStream } = await streamText({
              model,
              system: SYSTEM_PROMPT,
              prompt: context,
            })

            let fullResponse = ''

            for await (const chunk of textStream) {
              fullResponse += chunk
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ type: 'token', text: chunk, speaker, turn })}\n\n`
                )
              )
            }

            // Store message
            collectedMessages.push({
              speaker,
              content: fullResponse,
              turnNumber: turn,
            })

            // Update context for next turn
            context += `\n\n[${speaker.toUpperCase()} - Turn ${turn}]: ${fullResponse}`

            // Send turn_end event
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'turn_end', speaker, turn, content: fullResponse })}\n\n`
              )
            )
          }

          // Persist to MongoDB
          discussion.messages = collectedMessages.map((m) => ({
            ...m,
            createdAt: new Date(),
          }))
          discussion.status = 'completed'
          discussion.completedAt = new Date()
          await discussion.save()

          // Send complete event
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'complete', messageCount: collectedMessages.length })}\n\n`
            )
          )

          controller.close()
        } catch (error) {
          console.error('Streaming error:', error)

          const errorMessage = error instanceof Error ? error.message : 'Unknown error'

          // Update discussion status
          discussion.status = 'error'
          discussion.error = errorMessage
          await discussion.save()

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: 'error', message: errorMessage })}\n\n`
            )
          )
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch (error) {
    console.error('POST /api/chat error:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to start discussion' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
```

**Step 2: Create api/chat directory and file**

Run:
```bash
mkdir -p /home/purge-developer/dev/python-scripts/ai-discussion/app/api/chat
```

Then write the file.

**Step 3: Verify TypeScript compiles**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion && npx tsc --noEmit 2>&1 | grep -i "route.ts" || echo "No errors"
```

Expected: "No errors"

**Step 4: Commit**

```bash
git add app/api/chat/route.ts
git commit -m "feat: add AI orchestration endpoint with Vercel AI SDK"
```

---

## Task 7: Refactor ChatBubble Component

**Files:**
- Modify: `components/ChatBubble.tsx`

**Step 1: Update with new theme colors**

Replace entire file:

```tsx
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
```

**Step 2: Commit**

```bash
git add components/ChatBubble.tsx
git commit -m "refactor: ChatBubble with Tailwind v4 theme colors"
```

---

## Task 8: Refactor DiscussionChat Component

**Files:**
- Rename: `components/StreamingChat.tsx` → `components/DiscussionChat.tsx`

**Step 1: Create new DiscussionChat component**

```tsx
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
```

**Step 2: Remove old StreamingChat.tsx**

Run:
```bash
rm /home/purge-developer/dev/python-scripts/ai-discussion/components/StreamingChat.tsx
```

**Step 3: Commit**

```bash
git add components/DiscussionChat.tsx
git rm components/StreamingChat.tsx
git commit -m "refactor: replace StreamingChat with DiscussionChat"
```

---

## Task 9: Update Discussion Page (await params)

**Files:**
- Modify: `app/discussions/[id]/page.tsx`

**Step 1: Rewrite with Next.js 16 params pattern**

Replace entire file:

```tsx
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
          initialStatus={discussion.status}
        />
      </div>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add app/discussions/[id]/page.tsx
git commit -m "refactor: discussion page with Next.js 16 async params"
```

---

## Task 10: Update Middleware for ACCESS_CODE Auth

**Files:**
- Modify: `middleware.ts`

**Step 1: Rewrite middleware**

Replace entire file:

```ts
import { NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const accessCode = process.env.ACCESS_CODE

  // Skip auth if no ACCESS_CODE configured
  if (!accessCode) {
    return NextResponse.next()
  }

  // Allow login page and static assets
  if (
    pathname === '/login' ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next()
  }

  // Check for valid access token
  const accessToken = request.cookies.get('access_token')?.value

  if (accessToken !== accessCode) {
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
```

**Step 2: Commit**

```bash
git add middleware.ts
git commit -m "refactor: middleware for ACCESS_CODE authentication"
```

---

## Task 11: Update Login Page with Server Action

**Files:**
- Modify: `app/login/page.tsx`

**Step 1: Rewrite login page**

Replace entire file:

```tsx
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

async function authenticate(formData: FormData) {
  'use server'

  const code = formData.get('code') as string
  const accessCode = process.env.ACCESS_CODE

  if (!accessCode) {
    redirect('/')
  }

  if (code === accessCode) {
    const cookieStore = await cookies()
    cookieStore.set('access_token', code, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 1 week
    })
    redirect('/')
  }

  redirect('/login?error=invalid')
}

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <form
        action={authenticate}
        className="w-full max-w-sm p-6 bg-surface rounded-lg shadow-lg border border-border"
      >
        <h1 className="text-xl font-bold text-text mb-2">AI Discussion Platform</h1>
        <p className="text-text-muted text-sm mb-6">Enter access code to continue</p>

        {error && (
          <div className="mb-4 p-3 bg-error-light border border-error/20 rounded-lg text-error text-sm">
            Invalid access code. Please try again.
          </div>
        )}

        <input
          name="code"
          type="password"
          placeholder="Access code"
          required
          autoFocus
          className="w-full px-3 py-2 border border-border rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-gemini"
        />

        <button
          type="submit"
          className="w-full py-2 bg-gemini text-white rounded-lg font-medium hover:bg-blue-600 transition-colors"
        >
          Enter
        </button>
      </form>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add app/login/page.tsx
git commit -m "refactor: login page with Server Action and async searchParams"
```

---

## Task 12: Update Home Page

**Files:**
- Modify: `app/page.tsx`

**Step 1: Simplify home page**

Replace entire file:

```tsx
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
```

**Step 2: Update DiscussionList to match new shape**

Modify `components/DiscussionList.tsx`:

```tsx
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
```

**Step 3: Commit**

```bash
git add app/page.tsx components/DiscussionList.tsx
git commit -m "refactor: home page and DiscussionList with simplified data shape"
```

---

## Task 13: Clean Up Old Files

**Files:**
- Delete: `app/api/discussions/route.ts`
- Delete: `app/api/discussions/[id]/route.ts`
- Delete: `app/api/discussions/[id]/stream/route.ts`
- Delete: `app/api/auth/verify/route.ts`
- Delete: `lib/ai/openai.ts`
- Delete: `lib/ai/gemini.ts`
- Delete: `lib/ai/prompts.ts`
- Delete: `lib/auth.ts`

**Step 1: Remove old API routes**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion
rm -rf app/api/discussions
rm -rf app/api/auth
```

**Step 2: Remove old AI lib files**

Run:
```bash
rm -rf lib/ai
rm -f lib/auth.ts
```

**Step 3: Commit**

```bash
git add -A
git commit -m "chore: remove deprecated API routes and lib files"
```

---

## Task 14: Final Verification

**Step 1: Run TypeScript check**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion && npx tsc --noEmit
```

Expected: No errors.

**Step 2: Run lint**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion && npm run lint
```

Expected: No errors or only warnings.

**Step 3: Start dev server and test**

Run:
```bash
cd /home/purge-developer/dev/python-scripts/ai-discussion && npm run dev
```

Manual test:
1. Visit http://localhost:3000/login
2. Enter ACCESS_CODE
3. Create a new discussion
4. Watch streaming complete
5. Verify discussion appears in list

**Step 4: Final commit**

```bash
git add -A
git commit -m "chore: final cleanup and verification"
```

---

Plan complete and saved to `docs/plans/2025-12-19-ai-discussion-implementation.md`.

**Two execution options:**

1. **Subagent-Driven (this session)** - I dispatch fresh subagent per task, review between tasks, fast iteration

2. **Parallel Session (separate)** - Open new session with executing-plans, batch execution with checkpoints

Which approach?
