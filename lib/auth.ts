import { cookies } from 'next/headers';

const AUTH_COOKIE = 'ai-discussion-auth';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function createAuthToken(): string {
  const secret = process.env.AUTH_SECRET!;
  const timestamp = Date.now();
  const payload = `${timestamp}:${secret}`;
  return Buffer.from(payload).toString('base64');
}

export function verifyAuthToken(token: string): boolean {
  try {
    const secret = process.env.AUTH_SECRET!;
    const decoded = Buffer.from(token, 'base64').toString();
    const [timestamp, tokenSecret] = decoded.split(':');

    if (tokenSecret !== secret) return false;

    const tokenAge = Date.now() - parseInt(timestamp);
    const maxAge = COOKIE_MAX_AGE * 1000;

    return tokenAge < maxAge;
  } catch {
    return false;
  }
}

export async function setAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE, createAuthToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });
}

export async function getAuthCookie(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(AUTH_COOKIE)?.value;
}

export async function clearAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE);
}

export function verifyPin(pin: string): boolean {
  return pin === process.env.ACCESS_PIN;
}
