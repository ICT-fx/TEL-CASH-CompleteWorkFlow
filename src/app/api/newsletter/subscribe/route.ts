import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { ipHash, normalizeEmail, rateLimited } from '@/lib/crm/newsletter';
import { subscribe } from '@/lib/crm/subscriptions';
import { MARKETING_PAUSED } from '@/lib/crm/pause';

export const dynamic = 'force-dynamic';

// Réponse identique que l'adresse soit nouvelle, déjà inscrite ou bloquée :
// on ne révèle jamais l'existence d'une adresse.
const GENERIC = { ok: true };

export async function POST(req: Request) {
  if (MARKETING_PAUSED) return NextResponse.json({ ok: false, error: 'paused' }, { status: 503 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'inconnu';
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 });
  }
  let body: any = {};
  try { body = await req.json(); } catch { /* corps vide */ }

  // Pot de miel : champ invisible rempli = robot. On fait comme si tout allait bien.
  if (body?.website) return NextResponse.json(GENERIC);

  const email = normalizeEmail(body?.email);
  if (!email) return NextResponse.json({ ok: false, error: 'invalid_email' }, { status: 400 });
  if (body?.consent !== true) return NextResponse.json({ ok: false, error: 'consent_required' }, { status: 400 });

  try {
    const outcome = await subscribe(createAdminClient(), email, {
      ipHash: ipHash(ip),
      source: typeof body?.source === 'string' ? body.source.slice(0, 40) : 'site',
    });
    // Seul un échec technique d'envoi est remonté (l'utilisateur peut réessayer).
    if (outcome === 'send_failed') return NextResponse.json({ ok: false, error: 'temporary' }, { status: 503 });
    return NextResponse.json(GENERIC);
  } catch (e: any) {
    console.error('[newsletter] inscription :', e?.message);
    return NextResponse.json({ ok: false, error: 'temporary' }, { status: 503 });
  }
}
