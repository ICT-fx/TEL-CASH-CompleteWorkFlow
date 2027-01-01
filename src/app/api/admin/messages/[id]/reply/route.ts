import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';
import { sendContactReplyEmail } from '@/lib/email';
import { normalizeReplyBody, replySubject } from '@/lib/admin/contactReply';

export const runtime = 'nodejs';

// POST /api/admin/messages/[id]/reply — { body: string }
// Envoie la réponse au client par e-mail, la garde dans la conversation
// (migration 047) et range le message dans « Traités ».
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { profile, response } = await requireAdmin();
  if (response) return response;
  const { id } = await context.params;

  let payload: any;
  try { payload = await request.json(); } catch { payload = {}; }
  const check = normalizeReplyBody(payload?.body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const db = createAdminClient();
  const { data: msg, error: readError } = await db
    .from('contact_messages')
    .select('id, created_at, name, email, order_ref, message')
    .eq('id', id)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if (!msg) return NextResponse.json({ error: 'Message introuvable.' }, { status: 404 });

  // 1) L'e-mail d'abord : si l'envoi échoue, rien n'est enregistré et le texte
  //    reste dans le champ de saisie pour réessayer.
  const sent = await sendContactReplyEmail({
    to: msg.email,
    customerName: msg.name,
    subject: replySubject(msg.order_ref),
    reply: check.body,
    originalMessage: msg.message,
    originalDate: msg.created_at,
  });
  if (!sent.sent) {
    console.error('[admin/messages/reply] envoi impossible :', sent.reason);
    return NextResponse.json(
      { error: "L'e-mail n'a pas pu partir. Réessayez dans un instant ; si ça continue, prévenez l'agence." },
      { status: 502 },
    );
  }

  // 2) Trace dans la conversation + message rangé dans « Traités ».
  const authorName = String(profile?.full_name || profile?.email || '').trim().slice(0, 120) || null;
  const { data: reply, error: insertError } = await db
    .from('contact_message_replies')
    .insert({ message_id: msg.id, body: check.body, author_id: profile!.id, author_name: authorName })
    .select('id, created_at, body, author_name')
    .single();
  if (insertError) console.error('[admin/messages/reply] trace en base impossible :', insertError.message);

  await db
    .from('contact_messages')
    .update({ handled_at: new Date().toISOString(), handled_by: profile!.id })
    .eq('id', msg.id)
    .is('handled_at', null);

  return NextResponse.json({ ok: true, reply: reply ?? null, saved: !insertError });
}
