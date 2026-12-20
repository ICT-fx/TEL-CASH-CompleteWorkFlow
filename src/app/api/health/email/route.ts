import { NextResponse } from 'next/server';
import { summarize, type ResendEmail } from '@/lib/crm/emailHealth';

// Santé des e-mails, lue par la surveillance quotidienne. Réponse agrégée,
// sans aucune donnée personnelle : dates du dernier envoi livré par type,
// nombre d'échecs, alertes. Mise en cache CDN 10 minutes.
export const dynamic = 'force-dynamic';
const CACHE = { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=60' };

export async function GET() {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    return NextResponse.json({ provider: process.env.SMTP_HOST ? 'smtp' : 'none', note: 'Indicateurs disponibles seulement avec Resend.' });
  }
  const emails: ResendEmail[] = [];
  let after: string | undefined;
  try {
    // Jusqu'à 300 derniers envois (3 pages de 100).
    for (let page = 0; page < 3; page++) {
      const url = new URL('https://api.resend.com/emails');
      url.searchParams.set('limit', '100');
      if (after) url.searchParams.set('after', after);
      const r = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' });
      if (!r.ok) return NextResponse.json({ provider: 'resend', error: `Resend HTTP ${r.status}` }, { status: 502 });
      const j: any = await r.json();
      const data: any[] = j?.data || [];
      for (const e of data) emails.push({ subject: e.subject || '', created_at: e.created_at, last_event: e.last_event });
      if (!j?.has_more || !data.length) break;
      after = data[data.length - 1].id;
    }
  } catch {
    return NextResponse.json({ provider: 'resend', error: 'Resend injoignable' }, { status: 502 });
  }
  return NextResponse.json({ provider: 'resend', checkedAt: new Date().toISOString(), ...summarize(emails) }, { headers: CACHE });
}
