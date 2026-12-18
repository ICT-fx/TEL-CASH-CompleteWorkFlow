import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/auth';

// GET /api/admin/messages — messages du formulaire /contact (les 300 derniers).
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  const { data, error } = await createAdminClient()
    .from('contact_messages')
    .select('id, created_at, name, email, order_ref, message, email_sent, email_error, handled_at')
    .order('created_at', { ascending: false })
    .limit(300);

  // Table absente = migration 045 pas encore appliquée : on le dit à l'écran.
  if (error) return NextResponse.json({ messages: [], setupMissing: true, error: error.message });
  return NextResponse.json({ messages: data || [], setupMissing: false });
}
