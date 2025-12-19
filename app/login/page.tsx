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
