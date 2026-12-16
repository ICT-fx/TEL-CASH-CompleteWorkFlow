import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { allowed, homeFor, sanitizePermissions } from '@/lib/admin/permissions';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
          cookiesToSet.forEach(({ name, value }: { name: string; value: string }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options?: any }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session
  const { data: { user } } = await supabase.auth.getUser();

  // ============================================================
  // ADMIN ROUTE PROTECTION
  // Block access to /admin/* if user is not authenticated or not admin
  // ============================================================
  const isAdminRoute = request.nextUrl.pathname.startsWith('/admin');
  const isAdminApi = request.nextUrl.pathname.startsWith('/api/admin');

  if (isAdminRoute || isAdminApi) {
    if (!user) {
      // Not authenticated → redirect to login (pages) or return 401 (API)
      if (isAdminApi) {
        return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
      }
      const loginUrl = new URL('/auth/login', request.url);
      loginUrl.searchParams.set('redirect', request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Check admin role via profiles table
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    const role = profile?.role;
    if (role !== 'admin' && role !== 'staff') {
      // Not admin → redirect to home (pages) or return 403 (API)
      if (isAdminApi) {
        return NextResponse.json({ error: 'Accès interdit' }, { status: 403 });
      }
      return NextResponse.redirect(new URL('/', request.url));
    }

    // Employé : seulement les rubriques cochées par Édouard (lib/admin/permissions).
    if (role === 'staff') {
      const { data: accessRow } = await supabase
        .from('staff_access')
        .select('permissions')
        .eq('user_id', user.id)
        .maybeSingle();
      const access = { isOwner: false, permissions: sanitizePermissions(accessRow?.permissions) };
      if (!allowed(access, request.nextUrl.pathname, request.method)) {
        if (isAdminApi) {
          return NextResponse.json({ error: "Tu n'as pas accès à cette rubrique. Demande à un administrateur." }, { status: 403 });
        }
        const home = homeFor(access);
        const target = home && home !== request.nextUrl.pathname ? home : '/';
        return NextResponse.redirect(new URL(target, request.url));
      }
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
