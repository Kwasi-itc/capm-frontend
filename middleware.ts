import { NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  // Note: We're using localStorage for token storage (Zustand persist)
  // Middleware runs on the server and can't access localStorage
  // Auth checks are handled in the client-side layout components instead
  
  // For now, just let all requests through
  // If you want to use middleware auth, you'll need to store tokens in httpOnly cookies
  return NextResponse.next()
  
  /* ALTERNATIVE: Cookie-based auth (commented out for localStorage approach)
  const { pathname } = request.nextUrl
  
  const isProtectedRoute = pathname.startsWith('/dashboard') || 
                          pathname.startsWith('/projects') || 
                          pathname.startsWith('/workspace') ||
                          pathname.startsWith('/playground')
  
  const isAuthRoute = pathname.startsWith('/login')
  const token = request.cookies.get('accessToken')?.value
  
  if (isProtectedRoute && !token) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  
  if (isAuthRoute && token) {
    return NextResponse.redirect(new URL('/projects', request.url))
  }
  
  return NextResponse.next()
  */
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}


