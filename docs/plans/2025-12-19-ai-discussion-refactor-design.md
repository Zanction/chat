# AI Discussion Generator - 2025 Standards Refactor

**Date:** 2025-12-19
**Status:** Approved

## Overview

Refactor the AI Discussion Generator to use Next.js 16, React 19, Tailwind CSS v4, and Vercel AI SDK patterns.

## Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| Next.js | 16.1 | Framework |
| React | 19.2 | UI library |
| Tailwind CSS | 4.0 | Styling (zero-config) |
| Mongoose | 9.0 | MongoDB ODM |
| Vercel AI SDK | latest | AI orchestration |

**New packages to install:**
- `ai`
- `@ai-sdk/openai`
- `@ai-sdk/google`

## Architecture Decisions

### 1. AI Orchestration
- **Choice:** Vercel AI SDK with `streamText`
- **Rationale:** Built-in SSE handling, cleaner token streaming, provider abstraction

### 2. Form Handling
- **Choice:** Server Actions + `useActionState` + `useOptimistic`
- **Rationale:** React 19 standard, no API routes for mutations, instant feedback

### 3. Streaming Display
- **Choice:** Custom hook consuming SSE (not `useChat`)
- **Rationale:** Two-AI orchestration requires custom event format

### 4. Persistence Strategy
- **Choice:** Stream-then-persist
- **Rationale:** Fewer DB writes, simpler error handling

### 5. Theming
- **Choice:** Minimal `@theme` in globals.css
- **Rationale:** YAGNI - only define what's needed

### 6. Authentication
- **Choice:** ENV-based ACCESS_CODE with middleware
- **Rationale:** Simple gate for focused app

## File Structure

```
ai-discussion/
├── app/
│   ├── globals.css              # Tailwind v4 @theme config
│   ├── layout.tsx
│   ├── page.tsx                 # Server Component: list discussions
│   ├── actions.ts               # 'use server' mutations
│   ├── login/page.tsx           # Access code form
│   ├── discussions/[id]/
│   │   └── page.tsx             # Discussion viewer (awaits params)
│   └── api/chat/route.ts        # AI SDK streaming endpoint
├── components/
│   ├── NewDiscussionForm.tsx    # useActionState + useOptimistic
│   ├── DiscussionChat.tsx       # Custom SSE consumer
│   ├── DiscussionList.tsx       # List component
│   └── ChatBubble.tsx           # Styled message bubble
├── lib/
│   ├── db.ts                    # Mongoose singleton (existing)
│   ├── models/Discussion.ts     # Schema (existing)
│   └── auth.ts                  # Access code validation
└── middleware.ts                # Protect routes with ACCESS_CODE
```

## Key Implementation Details

### Tailwind v4 Configuration

No `tailwind.config.ts`. All theming in `globals.css`:

```css
@import "tailwindcss";

@theme {
  --color-gemini: #4285f4;
  --color-gemini-light: #e8f0fe;
  --color-openai: #10a37f;
  --color-openai-light: #d1fae5;
  --color-surface: #ffffff;
  --color-background: #f9fafb;
  --color-border: #e5e7eb;
  --color-text: #111827;
  --color-text-muted: #6b7280;
}
```

### Server Actions Pattern

```ts
'use server'

export async function createDiscussion(
  prevState: CreateDiscussionState,
  formData: FormData
): Promise<CreateDiscussionState> {
  // Validate, create in DB, redirect
}
```

### Next.js 16 Params Handling

```ts
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params  // Must await
}
```

### AI Orchestration Loop

```ts
for (let turn = 1; turn <= totalTurns; turn++) {
  const model = turn % 2 === 1
    ? google('gemini-2.0-flash')
    : openai('gpt-4o-mini')

  const { textStream } = await streamText({ model, system, prompt })

  for await (const chunk of textStream) {
    // Stream to client via SSE
  }
}
// Persist complete discussion to MongoDB
```

## Migration Checklist

- [ ] Install Vercel AI SDK packages
- [ ] Update `globals.css` to Tailwind v4 format
- [ ] Create `app/actions.ts` with Server Actions
- [ ] Refactor `NewDiscussionForm` to use `useActionState`
- [ ] Refactor `middleware.ts` for ACCESS_CODE auth
- [ ] Refactor `login/page.tsx` with Server Action
- [ ] Create new `/api/chat/route.ts` with AI SDK
- [ ] Refactor `DiscussionChat` component
- [ ] Update `discussions/[id]/page.tsx` to await params
- [ ] Remove old API routes (`/api/discussions/*`)
- [ ] Remove old AI lib files (`lib/ai/*`)
- [ ] Test full flow
- [ ] Clean up unused files

## Environment Variables

```env
MONGODB_URI=mongodb://...
OPENAI_API_KEY=sk-...
GOOGLE_GENERATIVE_AI_API_KEY=...
ACCESS_CODE=your-secret-code
```

Note: Vercel AI SDK uses `GOOGLE_GENERATIVE_AI_API_KEY` (not `GOOGLE_API_KEY`).
