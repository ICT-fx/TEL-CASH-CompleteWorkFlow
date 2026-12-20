import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { siteUrl } from '@/lib/crm/newsletter';
import { confirm } from '@/lib/crm/subscriptions';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get('t') || '';
  let r = 'invalid';
  try { r = await confirm(createAdminClient(), t); } catch (e: any) { console.error('[newsletter] confirmation :', e?.message); r = 'error'; }
  return NextResponse.redirect(`${siteUrl()}/newsletter/confirmee?r=${r}`, 303);
}
