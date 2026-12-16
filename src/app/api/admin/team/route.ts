import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { createAdminClient } from '@/lib/supabase-admin';
import { requireOwner } from '@/lib/auth';
import { ALL_PERMISSIONS, sanitizePermissions } from '@/lib/admin/permissions';

// Écran Équipe (réservé aux administrateurs) : qui a accès au back-office et à quoi.
//  GET    → liste des comptes (administrateurs + employés)
//  POST   → ajouter quelqu'un (compte existant, ou nouveau compte avec mot de passe provisoire)
//  PATCH  → changer le type de compte ou les accès
//  DELETE → retirer l'accès (le compte client reste, il ne voit plus le back-office)

type Kind = 'admin' | 'staff';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function tempPassword(): string {
  // 12 caractères lisibles (sans 0/O/1/l/I), assez solides pour un premier accès.
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(12);
  let out = '';
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function staffTableReady(db: any): Promise<boolean> {
  const { error } = await db.from('staff_access').select('user_id').limit(1);
  return !error;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function adminCount(db: any): Promise<number> {
  const { count } = await db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin');
  return count ?? 0;
}

export async function GET() {
  const { profile, response } = await requireOwner();
  if (response) return response;
  const db = createAdminClient();
  const ready = await staffTableReady(db);

  const { data: people, error } = await db
    .from('profiles')
    .select('id, email, full_name, role, created_at')
    .in('role', ready ? ['admin', 'staff'] : ['admin'])
    .order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const access = new Map<string, { permissions: string[]; updated_at: string | null }>();
  if (ready) {
    const { data } = await db.from('staff_access').select('user_id, permissions, updated_at');
    for (const r of data ?? []) access.set(r.user_id, { permissions: r.permissions ?? [], updated_at: r.updated_at });
  }

  return NextResponse.json({
    ready,
    me: profile.id,
    members: (people ?? []).map((p) => ({
      id: p.id,
      email: p.email,
      full_name: p.full_name,
      kind: p.role as Kind,
      permissions: p.role === 'admin' ? ALL_PERMISSIONS : sanitizePermissions(access.get(p.id)?.permissions),
      since: p.created_at,
    })),
  });
}

export async function POST(request: Request) {
  const { profile, response } = await requireOwner();
  if (response) return response;
  const db = createAdminClient();
  if (!(await staffTableReady(db))) {
    return NextResponse.json({ error: 'La mise à jour de la base n’est pas encore faite (migration 044). Réessaie après.' }, { status: 409 });
  }

  const body = await request.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const fullName = String(body.full_name || '').trim().slice(0, 80);
  const kind: Kind = body.kind === 'admin' ? 'admin' : 'staff';
  const permissions = kind === 'admin' ? [] : sanitizePermissions(body.permissions);
  if (!EMAIL.test(email)) return NextResponse.json({ error: 'Adresse e-mail invalide.' }, { status: 400 });
  if (kind === 'staff' && permissions.length === 0) {
    return NextResponse.json({ error: 'Coche au moins une rubrique pour cet employé.' }, { status: 400 });
  }

  // Compte déjà existant (client du site, ancien employé…) ?
  const { data: existing } = await db.from('profiles').select('id, role, full_name').ilike('email', email.replace(/[\\%_]/g, (c) => `\\${c}`)).maybeSingle();
  let userId = existing?.id as string | undefined;
  let password: string | null = null;

  if (existing?.role === 'admin' || existing?.role === 'staff') {
    return NextResponse.json({ error: 'Cette personne a déjà accès au back-office. Modifie ses accès dans la liste.' }, { status: 409 });
  }

  if (!userId) {
    const chosen = typeof body.password === 'string' ? body.password.trim() : '';
    if (chosen && chosen.length < 10) {
      return NextResponse.json({ error: 'Le mot de passe doit faire au moins 10 caractères.' }, { status: 400 });
    }
    const pwd = chosen || tempPassword();
    password = pwd;
    const { data: created, error } = await db.auth.admin.createUser({
      email,
      password: pwd,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error || !created?.user) {
      return NextResponse.json({ error: `Création du compte impossible : ${error?.message || 'erreur inconnue'}` }, { status: 400 });
    }
    userId = created.user.id;
    // Le profil est créé par le trigger on_auth_user_created ; on attend qu'il existe.
    for (let i = 0; i < 5; i++) {
      const { data } = await db.from('profiles').select('id').eq('id', userId).maybeSingle();
      if (data) break;
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  const { error: upErr } = await db.from('profiles')
    .update({ role: kind, ...(fullName && !existing?.full_name ? { full_name: fullName } : {}) })
    .eq('id', userId);
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

  if (kind === 'staff') {
    const { error: accErr } = await db.from('staff_access').upsert({
      user_id: userId, permissions, created_by: profile.id, updated_by: profile.id, updated_at: new Date().toISOString(),
    });
    if (accErr) return NextResponse.json({ error: accErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: userId, email, password, existingAccount: Boolean(existing) });
}

export async function PATCH(request: Request) {
  const { profile, response } = await requireOwner();
  if (response) return response;
  const db = createAdminClient();
  const body = await request.json().catch(() => ({}));
  const id = String(body.id || '');
  const kind: Kind = body.kind === 'admin' ? 'admin' : 'staff';
  const permissions = kind === 'admin' ? [] : sanitizePermissions(body.permissions);
  if (!id) return NextResponse.json({ error: 'Compte manquant.' }, { status: 400 });

  const { data: target } = await db.from('profiles').select('id, role').eq('id', id).maybeSingle();
  if (!target || (target.role !== 'admin' && target.role !== 'staff')) {
    return NextResponse.json({ error: 'Compte introuvable dans l’équipe.' }, { status: 404 });
  }
  if (kind === 'staff') {
    if (id === profile.id) return NextResponse.json({ error: 'Tu ne peux pas retirer tes propres droits d’administrateur.' }, { status: 400 });
    if (target.role === 'admin' && (await adminCount(db)) <= 1) {
      return NextResponse.json({ error: 'Il doit rester au moins un administrateur.' }, { status: 400 });
    }
    if (permissions.length === 0) return NextResponse.json({ error: 'Coche au moins une rubrique, ou retire l’accès.' }, { status: 400 });
  }

  const { error } = await db.from('profiles').update({ role: kind }).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (kind === 'staff') {
    const { error: accErr } = await db.from('staff_access').upsert({
      user_id: id, permissions, updated_by: profile.id, updated_at: new Date().toISOString(),
    });
    if (accErr) return NextResponse.json({ error: accErr.message }, { status: 500 });
  } else {
    await db.from('staff_access').delete().eq('user_id', id);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const { profile, response } = await requireOwner();
  if (response) return response;
  const db = createAdminClient();
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Compte manquant.' }, { status: 400 });
  if (id === profile.id) return NextResponse.json({ error: 'Tu ne peux pas retirer ton propre accès.' }, { status: 400 });

  const { data: target } = await db.from('profiles').select('id, role').eq('id', id).maybeSingle();
  if (!target) return NextResponse.json({ error: 'Compte introuvable.' }, { status: 404 });
  if (target.role === 'admin' && (await adminCount(db)) <= 1) {
    return NextResponse.json({ error: 'Il doit rester au moins un administrateur.' }, { status: 400 });
  }
  const { error } = await db.from('profiles').update({ role: 'customer' }).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await db.from('staff_access').delete().eq('user_id', id);
  return NextResponse.json({ ok: true });
}
