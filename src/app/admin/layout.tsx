'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect, useState } from 'react';
import {
  Home,
  Package,
  ShoppingCart,
  Users,
  LogOut,
  ChevronLeft,
  Menu,
  Store,
  RotateCcw,
  BarChart3,
  Search,
  KeyRound,
  Euro,
  Activity,
  UserCog,
} from 'lucide-react';
import { allowed, type Access, type Permission } from '@/lib/admin/permissions';
import { CommandPalette, useCommandPalette } from '@/components/admin/CommandPalette';

// Menu regroupé (12 entrées → 6) : chaque entrée couvre plusieurs pages
// existantes, affichées en onglets en haut de la zone de contenu. Aucune
// page n'est déplacée ni supprimée : les anciennes adresses marchent toujours.
type BadgeKey = 'pending_orders' | 'pending_returns';
interface NavTab { href: string; label: string }
interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
  exact?: boolean;
  match: string[];
  badgeKey?: BadgeKey;
  tabs?: NavTab[];
}

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Pilotage',
    items: [
      { href: '/admin', label: "Aujourd'hui", icon: Home, exact: true, match: ['/admin'] },
      { href: '/admin/activite', label: 'Activité', icon: Activity, match: ['/admin/activite'] },
      { href: '/admin/stats', label: 'Trafic', icon: BarChart3, match: ['/admin/stats'] },
      { href: '/admin/ventes', label: 'Ventes et marge', icon: Euro, match: ['/admin/ventes'] },
    ],
  },
  {
    title: 'Boutique',
    items: [
      {
        href: '/admin/orders', label: 'Commandes', icon: ShoppingCart, badgeKey: 'pending_orders',
        match: ['/admin/orders', '/admin/verification-retrait', '/admin/carts'],
        tabs: [
          { href: '/admin/orders', label: 'Commandes' },
          { href: '/admin/verification-retrait', label: 'Vérifier un retrait' },
          { href: '/admin/carts', label: 'Paniers abandonnés' },
        ],
      },
      {
        href: '/admin/products', label: 'Catalogue', icon: Package,
        match: ['/admin/products', '/admin/prix', '/admin/margins'],
        tabs: [
          { href: '/admin/products', label: 'Produits' },
          { href: '/admin/prix', label: 'Prix' },
          { href: '/admin/margins', label: 'Marges' },
        ],
      },
      {
        href: '/admin/clients', label: 'Clients', icon: Users,
        match: ['/admin/clients', '/admin/blocklist', '/admin/disputes'],
        tabs: [
          { href: '/admin/clients', label: 'Clients' },
          { href: '/admin/blocklist', label: 'Liste noire' },
          { href: '/admin/disputes', label: 'Litiges' },
        ],
      },
      {
        href: '/admin/returns', label: 'Retours et SAV', icon: RotateCcw, badgeKey: 'pending_returns',
        match: ['/admin/returns', '/admin/messages'],
        tabs: [
          { href: '/admin/returns', label: 'Retours et SAV' },
          { href: '/admin/messages', label: 'Messages clients' },
        ],
      },
    ],
  },
  {
    title: 'Réglages',
    items: [
      { href: '/admin/equipe', label: 'Équipe et accès', icon: UserCog, match: ['/admin/equipe'] },
    ],
  },
];

// Menu filtré selon les accès du compte (lib/admin/permissions) : un employé
// ne voit que les rubriques qu'Édouard lui a ouvertes.
function visibleGroups(access: Access | null) {
  if (!access) return [];
  return navGroups
    .map((g) => ({
      ...g,
      items: g.items
        .map((item) => {
          const tabs = item.tabs?.filter((t) => allowed(access, t.href));
          const firstTab = tabs?.[0]?.href;
          if (item.tabs) return tabs && tabs.length ? { ...item, href: firstTab!, tabs } : null;
          return allowed(access, item.href) ? item : null;
        })
        .filter(Boolean) as NavItem[],
    }))
    .filter((g) => g.items.length > 0);
}

const MOBILE_TABS: { href: string; label: string; icon: typeof Home; exact?: boolean; badgeKey?: BadgeKey }[] = [
  { href: '/admin', label: 'Accueil', icon: Home, exact: true },
  { href: '/admin/orders', label: 'Commandes', icon: ShoppingCart, badgeKey: 'pending_orders' },
  { href: '/admin/verification-retrait', label: 'Retrait', icon: KeyRound },
  { href: '/admin/returns', label: 'Retours', icon: RotateCcw, badgeKey: 'pending_returns' },
];

const BADGE_COLORS: Record<BadgeKey, string> = { pending_orders: '#2563EB', pending_returns: '#C2263D' };

function isItemActive(item: NavItem, pathname: string): boolean {
  if (item.exact) return pathname === item.href;
  return item.match.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, loading, signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [access, setAccess] = useState<Access | null>(null);
  const palette = useCommandPalette();
  // pending_returns = demandes SAV à traiter + messages /contact non traités.
  const [counts, setCounts] = useState<{ pending_orders: number; pending_returns: number }>({
    pending_orders: 0,
    pending_returns: 0,
  });

  useEffect(() => {
    if (loading) return; // still loading auth state
    if (!user || !profile || (profile.role !== 'admin' && profile.role !== 'staff')) {
      router.push('/');
      return;
    }
    let cancelled = false;
    fetch('/api/admin/me')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((me: { isOwner: boolean; permissions: Permission[] }) => {
        if (cancelled) return;
        setAccess({ isOwner: me.isOwner, permissions: me.permissions });
        setAuthorized(true);
      })
      .catch(() => { if (!cancelled) router.push('/'); });
    return () => { cancelled = true; };
  }, [user, profile, loading, router]);

  // Refresh sidebar notification counts every 30s while admin is open.
  useEffect(() => {
    if (!authorized) return;
    let cancelled = false;
    const fetchCounts = async () => {
      try {
        const res = await fetch('/api/admin/notifications');
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setCounts({ pending_orders: data.pending_orders || 0, pending_returns: (data.pending_returns || 0) + (data.new_messages || 0) });
      } catch {}
    };
    fetchCounts();
    const id = setInterval(fetchCounts, 30000);
    return () => { cancelled = true; clearInterval(id); };
  }, [authorized, pathname]);

  const groups = visibleGroups(access);
  const activeItem = groups.flatMap((g) => g.items).find((i) => isItemActive(i, pathname));
  const mobileTabs = access ? MOBILE_TABS.filter((t) => allowed(access, t.href)) : [];

  const handleLogout = async () => {
    await signOut();
    router.push('/');
  };

  if (!authorized) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="admin-layout">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="admin-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          {!collapsed && (
            <Link href="/admin" className="sidebar-logo">
              <Store className="w-5 h-5" />
              <span>TEL & CASH</span>
            </Link>
          )}
          <button
            className="sidebar-toggle"
            onClick={() => { setCollapsed(!collapsed); setMobileOpen(false); }}
          >
            <ChevronLeft className={`w-4 h-4 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <button
          type="button"
          className={`sidebar-search ${collapsed ? 'collapsed' : ''}`}
          onClick={() => { setMobileOpen(false); palette.setOpen(true); }}
          title={collapsed ? 'Rechercher (Ctrl K)' : undefined}
        >
          <Search className="w-4 h-4 flex-shrink-0" aria-hidden />
          {!collapsed && <><span>Rechercher</span><kbd>Ctrl K</kbd></>}
        </button>

        <nav className="sidebar-nav" aria-label="Menu du back-office">
          {groups.map((group) => (
            <div key={group.title} className="sidebar-group">
              {!collapsed && <p className="sidebar-group-title">{group.title}</p>}
              {group.items.map((item) => {
                const isActive = isItemActive(item, pathname);
                const badgeCount = item.badgeKey ? counts[item.badgeKey] : 0;
                const badgeColor = item.badgeKey ? BADGE_COLORS[item.badgeKey] : '#2563EB';
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`sidebar-link ${isActive ? 'active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? item.label : undefined}
                    style={{ position: 'relative' }}
                  >
                    <span style={{ position: 'relative', display: 'flex' }}>
                      <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden />
                      {collapsed && badgeCount > 0 && (
                        <span className="sidebar-badge sidebar-badge-dot" style={{ background: badgeColor }}>
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )}
                    </span>
                    {!collapsed && (
                      <>
                        <span>{item.label}</span>
                        {badgeCount > 0 && (
                          <span className="sidebar-badge" style={{ background: isActive ? 'rgba(255,255,255,.25)' : badgeColor }}>
                            {badgeCount > 99 ? '99+' : badgeCount}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button onClick={handleLogout} className="sidebar-link" title={collapsed ? 'Déconnexion' : undefined}>
            <LogOut className="w-5 h-5 flex-shrink-0" />
            {!collapsed && <span>Déconnexion</span>}
          </button>
          {!collapsed && (
            <div className="sidebar-user">
              <div className="sidebar-user-avatar">
                {profile?.full_name?.[0]?.toUpperCase() || 'A'}
              </div>
              <div className="sidebar-user-info">
                <div className="sidebar-user-name">{profile?.full_name || 'Admin'}</div>
                <div className="sidebar-user-role">{access?.isOwner ? 'Administrateur' : 'Employé'}</div>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main content */}
      <div className={`admin-main ${collapsed ? 'expanded' : ''}`}>
        <header className="admin-topbar">
          <button
            className="admin-mobile-toggle"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="admin-breadcrumb">
            {activeItem?.label || 'Admin'}
          </div>
          <button type="button" className="admin-top-search" onClick={() => palette.setOpen(true)} aria-label="Rechercher">
            <Search className="w-5 h-5" aria-hidden />
          </button>
          <Link href="/" className="admin-back-site">
            <Store className="w-4 h-4" />
            <span>Voir le site</span>
          </Link>
        </header>
        <div className="admin-content">
          {activeItem?.tabs && (
            <nav className="admin-subtabs" aria-label={`Sections de ${activeItem.label}`}>
              {activeItem.tabs.map((tab) => {
                const current = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                return (
                  <Link key={tab.href} href={tab.href} className={`admin-subtab ${current ? 'active' : ''}`} aria-current={current ? 'page' : undefined}>
                    {tab.label}
                  </Link>
                );
              })}
            </nav>
          )}
          {children}
        </div>
      </div>

      {/* Barre du bas, téléphone uniquement : les 4 gestes du quotidien + le menu complet. */}
      <nav className="admin-mbar" aria-label="Menu téléphone">
        {mobileTabs.map((t) => {
          const active = t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`);
          const badge = t.badgeKey ? counts[t.badgeKey] : 0;
          return (
            <Link key={t.href} href={t.href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
              <span className="admin-mbar-ic"><t.icon className="w-5 h-5" aria-hidden />{badge > 0 && <span className="admin-mbar-badge">{badge > 99 ? '99+' : badge}</span>}</span>
              {t.label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu complet">
          <span className="admin-mbar-ic"><Menu className="w-5 h-5" aria-hidden /></span>
          Menu
        </button>
      </nav>

      <CommandPalette open={palette.open} onClose={() => palette.setOpen(false)} />
    </div>
  );
}
