import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { siteUrl, verifyEmailToken } from '@/lib/crm/newsletter';
import { unsubscribe } from '@/lib/crm/subscriptions';

export const dynamic = 'force-dynamic';

function list(v: string | null): 'newsletter' | 'review' {
  return v === 'review' ? 'review' : 'newsletter';
}

// GET : un clic dans l'e-mail ouvre la page de confirmation (les antivirus de
// messagerie ouvrent les liens : un GET ne doit rien modifier).
export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = new URLSearchParams({ t: u.searchParams.get('t') || '', l: list(u.searchParams.get('l')) });
  return NextResponse.redirect(`${siteUrl()}/newsletter/preferences?${q}`, 303);
}

// POST : désinscription en un clic (RFC 8058, Gmail/Yahoo) ou bouton de la page.
export async function POST(req: Request) {
  const u = new URL(req.url);
  let t = u.searchParams.get('t');
  let l = u.searchParams.get('l');
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('form')) {
    const f = await req.formData();
    t = t || String(f.get('t') || '');
    l = l || String(f.get('l') || '');
  }
  const email = verifyEmailToken(t || '');
  const fromPage = ct.includes('form') && !u.searchParams.get('t');
  if (!email) {
    return fromPage
      ? NextResponse.redirect(`${siteUrl()}/newsletter/preferences?e=invalid`, 303)
      : NextResponse.json({ ok: false }, { status: 400 });
  }
  try {
    await unsubscribe(createAdminClient(), email, list(l));
  } catch (e: any) {
    console.error('[newsletter] désinscription :', e?.message);
    return fromPage
      ? NextResponse.redirect(`${siteUrl()}/newsletter/preferences?e=temporary&t=${encodeURIComponent(t || '')}&l=${list(l)}`, 303)
      : NextResponse.json({ ok: false }, { status: 503 });
  }
  return fromPage
    ? NextResponse.redirect(`${siteUrl()}/newsletter/preferences?done=1&l=${list(l)}`, 303)
    : NextResponse.json({ ok: true });
}
