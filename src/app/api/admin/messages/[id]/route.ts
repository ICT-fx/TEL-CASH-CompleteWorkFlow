import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';

// PATCH /api/admin/messages/[id] — { handled: boolean } : marquer traité / à traiter.
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { profile, response } = await requireAdmin();
  if (response) return response;
  const { id } = await context.params;

  let body: any;
  try { body = await request.json(); } catch { body = {}; }
  const handled = Boolean(body?.handled);

  const { error } = await createAdminClient()
    .from('contact_messages')
    .update(handled ? { handled_at: new Date().toISOString(), handled_by: profile!.id } : { handled_at: null, handled_by: null })
    .eq('id', id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
