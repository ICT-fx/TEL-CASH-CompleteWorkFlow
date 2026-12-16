import { NextResponse } from 'next/server';
import { getAdminAccess, requireAdmin } from '@/lib/auth';
import { homeFor } from '@/lib/admin/permissions';

// GET /api/admin/me — qui est connecté et ce qu'il peut ouvrir (menu du back-office).
export async function GET() {
  const { profile, response } = await requireAdmin();
  if (response) return response;
  const access = await getAdminAccess(profile);
  return NextResponse.json({
    role: profile.role,
    isOwner: access.isOwner,
    permissions: access.permissions,
    home: homeFor(access),
  });
}
