import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/api/auth'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths
  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Check auth cookie
  const authCookie = request.cookies.get('ai-discussion-auth');

  if (!authCookie) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Basic token validation (full validation in auth.ts)
  try {
    const decoded = Buffer.from(authCookie.value, 'base64').toString();
    if (!decoded.includes(':')) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  } catch {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
