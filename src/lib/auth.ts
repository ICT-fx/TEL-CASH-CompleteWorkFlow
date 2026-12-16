import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from './supabase-server';
import { createAdminClient } from './supabase-admin';
import { ALL_PERMISSIONS, sanitizePermissions, type Access } from './admin/permissions';

// Get current authenticated user or return null
export async function getUser() {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

// Get current user's profile (with role)
export async function getUserProfile() {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  return profile;
}

// Require authentication — returns user or 401 response
export async function requireAuth() {
  const user = await getUser();
  if (!user) {
    return { user: null, response: NextResponse.json({ error: 'Non autorisé' }, { status: 401 }) };
  }
  return { user, response: null };
}

// Require back-office access (administrateur ou employé) — returns profile or 401/403.
// Le détail de ce qu'un employé peut ouvrir est vérifié par le middleware
// (lib/admin/permissions) avant d'arriver ici ; les routes qui exposent des
// données sensibles (marges, prix d'achat) relisent l'accès avec getAdminAccess().
export async function requireAdmin() {
  const profile = await getUserProfile();
  if (!profile) {
    return { profile: null, response: NextResponse.json({ error: 'Non autorisé' }, { status: 401 }) };
  }
  if (profile.role !== 'admin' && profile.role !== 'staff') {
    return { profile: null, response: NextResponse.json({ error: 'Accès interdit' }, { status: 403 }) };
  }
  return { profile, response: null };
}

/** Accès du compte connecté : administrateur (tout) ou employé (rubriques cochées). */
export async function getAdminAccess(profile: { id: string; role: string } | null): Promise<Access> {
  if (!profile) return { isOwner: false, permissions: [] };
  if (profile.role === 'admin') return { isOwner: true, permissions: [...ALL_PERMISSIONS] };
  if (profile.role !== 'staff') return { isOwner: false, permissions: [] };
  const { data, error } = await createAdminClient()
    .from('staff_access')
    .select('permissions')
    .eq('user_id', profile.id)
    .maybeSingle();
  if (error) return { isOwner: false, permissions: [] };
  return { isOwner: false, permissions: sanitizePermissions(data?.permissions) };
}

/** Réservé aux administrateurs (écran Équipe). */
export async function requireOwner() {
  const { profile, response } = await requireAdmin();
  if (response) return { profile: null, response };
  if (profile.role !== 'admin') {
    return { profile: null, response: NextResponse.json({ error: 'Réservé aux administrateurs' }, { status: 403 }) };
  }
  return { profile, response: null };
}
