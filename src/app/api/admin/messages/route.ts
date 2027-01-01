import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';

// GET /api/admin/messages — messages du formulaire /contact (les 300 derniers),
// chacun avec les réponses envoyées depuis le back-office (migration 047).
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const db = createAdminClient();
  const { data, error } = await db
    .from('contact_messages')
    .select('id, created_at, name, email, order_ref, message, email_sent, email_error, handled_at')
    .order('created_at', { ascending: false })
    .limit(300);

  // Table absente = migration 045 pas encore appliquée : on le dit à l'écran.
  if (error) return NextResponse.json({ messages: [], setupMissing: true, error: error.message });

  const messages = data || [];
  const byMessage = new Map<string, { id: string; created_at: string; body: string; author_name: string | null }[]>();
  if (messages.length) {
    const { data: replies, error: repliesError } = await db
      .from('contact_message_replies')
      .select('id, message_id, created_at, body, author_name')
      .in('message_id', messages.map((m) => m.id))
      .order('created_at', { ascending: true });
    // Table absente (migration 047 pas encore appliquée) : les réponses partent
    // quand même par e-mail, elles ne sont juste pas affichées ici.
    if (repliesError) console.error('[admin/messages] réponses illisibles :', repliesError.message);
    for (const r of replies || []) {
      const list = byMessage.get(r.message_id) || [];
      list.push({ id: r.id, created_at: r.created_at, body: r.body, author_name: r.author_name });
      byMessage.set(r.message_id, list);
    }
  }

  return NextResponse.json({
    messages: messages.map((m) => ({ ...m, replies: byMessage.get(m.id) || [] })),
    setupMissing: false,
  });
}
