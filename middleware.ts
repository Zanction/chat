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
