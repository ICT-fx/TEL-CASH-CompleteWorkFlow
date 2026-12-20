import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { normalizeEmail, sha256 } from '@/lib/crm/newsletter';
import { suppressionFor, verifySvix } from '@/lib/crm/webhook';

// Webhook Resend (rebonds, plaintes). À déclarer dans Resend → Webhooks avec
// les événements email.bounced et email.complained ; le secret « whsec_… »
// va dans la variable RESEND_WEBHOOK_SECRET.
// Idempotent : chaque événement (svix-id) n'est traité qu'une fois.
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET || '';
  const body = await req.text();
  const ok = verifySvix(secret, {
    id: req.headers.get('svix-id'),
    timestamp: req.headers.get('svix-timestamp'),
    signature: req.headers.get('svix-signature'),
  }, body);
  if (!ok) return NextResponse.json({ ok: false }, { status: 401 });

  let evt: any;
  try { evt = JSON.parse(body); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const type = String(evt?.type || '');
  const to: string[] = Array.isArray(evt?.data?.to) ? evt.data.to : [evt?.data?.to].filter(Boolean);
  const emails = to.map(normalizeEmail).filter((e): e is string => !!e);

  const db = createAdminClient();
  // Exclusion d'abord (idempotente), journal ensuite : si on plante entre les
  // deux, Resend renvoie l'événement et rien n'est perdu.
  const action = suppressionFor(type, evt?.data);
  if (action) {
    for (const email of emails) {
      await db.from('email_suppressions').upsert(
        { email_normalized: email, scope: action.scope, reason: action.reason },
        { onConflict: 'email_normalized,scope', ignoreDuplicates: true },
      );
      await db.from('newsletter_subscribers')
        .update({ status: action.reason === 'complaint' ? 'complained' : 'bounced', updated_at: new Date().toISOString() })
        .eq('email_normalized', email);
    }
  }
  const { error: dup } = await db.from('email_events').insert({
    provider_event_id: req.headers.get('svix-id'),
    type,
    email_hash: emails[0] ? sha256(emails[0]) : null,
  });
  if (dup) {
    if (dup.code === '23505') return NextResponse.json({ ok: true, duplicate: true });
    console.error('[resend-webhook] journal :', dup.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
