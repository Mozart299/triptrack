import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeRedirect } from '@/lib/redirect';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeRedirect(searchParams.get('next'));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // The link expired, was already used, or was opened in a different browser.
  // Keep the destination, so an invite isn't lost when they sign in instead.
  if (next === '/reset-password') {
    return NextResponse.redirect(`${origin}/forgot-password?error=link`);
  }
  return NextResponse.redirect(
    `${origin}/login?error=link&redirect=${encodeURIComponent(next)}`,
  );
}
