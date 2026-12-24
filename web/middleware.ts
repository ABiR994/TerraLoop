import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

// First line of defence for private areas: visitors without a session cookie are sent
// to the login page BEFORE any dashboard UI is rendered. Role checks still happen in the
// AuthGuard component, and every API endpoint re-verifies the token on the Express side.
export function middleware(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);
  if (!sessionCookie) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/operator/:path*', '/admin/:path*'],
};
