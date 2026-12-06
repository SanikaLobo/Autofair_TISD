import { type NextRequest, NextResponse } from 'next/server';

// Pure pass-through — no Supabase calls, no route blocking.
// Auth is handled entirely by MongoDB JWT + Zustand persist store.
export async function proxy(request: NextRequest) {
  return NextResponse.next({ request });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
