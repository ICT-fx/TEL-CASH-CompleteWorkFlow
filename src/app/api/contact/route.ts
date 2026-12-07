import { NextResponse } from 'next/server';
import { sendContactMessageEmail } from '@/lib/email';

export const runtime = 'nodejs';

// Limite simple en mémoire : 5 envois par IP et par 15 minutes (par instance).
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'inconnu';
  if (limited(ip)) {
    return NextResponse.json({ ok: false, error: 'Trop de messages, réessayez dans quelques minutes.' }, { status: 429 });
  }
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Requête invalide.' }, { status: 400 });
  }
  // Champ piège invisible : rempli = robot. On répond « ok » sans rien envoyer.
  if (typeof body?.website === 'string' && body.website.trim() !== '') {
    return NextResponse.json({ ok: true });
  }
  const name = String(body?.name || '').trim().slice(0, 120);
  const email = String(body?.email || '').trim().slice(0, 200);
  const orderRef = String(body?.orderRef || '').trim().slice(0, 60);
  const message = String(body?.message || '').trim().slice(0, 5000);
  if (!name || !EMAIL_RE.test(email) || message.length < 5) {
    return NextResponse.json({ ok: false, error: 'Merci de remplir nom, email valide et message.' }, { status: 400 });
  }
  const res = await sendContactMessageEmail({ name, email, orderRef, message });
  if (!res.sent) {
    console.error('[contact] envoi impossible :', res.reason);
    return NextResponse.json(
      { ok: false, error: "L'envoi a échoué. Appelez-nous ou écrivez à infos@telandcash.fr." },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true });
}
