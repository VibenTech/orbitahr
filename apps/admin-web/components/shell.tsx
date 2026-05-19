'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';
import {
  LayoutDashboard,
  Building2,
  InboxIcon,
  LogOut,
  Menu,
  X,
  Zap,
  ChevronRight,
  ClipboardCheck,
  Package,
} from 'lucide-react';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/products', label: 'Products', icon: Package },
  {
    href: '/dev-test',
    label: 'Dev Test',
    icon: ClipboardCheck,
    flagship: true,
  },
  { href: '/tenants', label: 'Tenants', icon: Building2 },
  { href: '/demo-requests', label: 'Demo Requests', icon: InboxIcon },
];

function getInitials(str: string) {
  return str.slice(0, 2).toUpperCase();
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { admin, isAuthenticated, logout, restore } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    restore().then(() => setReady(true));
  }, [restore]);

  useEffect(() => {
    if (ready && !isAuthenticated) router.replace('/login');
  }, [ready, isAuthenticated, router]);

  if (!ready || !isAuthenticated) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--background)' }}>
        <div className="admin-spinner" />
      </div>
    );
  }

  const currentNav = navItems.find((n) => pathname.startsWith(n.href));

  return (
    <div className="admin-shell">
      {/* Sidebar */}
      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`}>
        {/* Logo */}
        <div className="admin-sidebar-logo">
          <div className="admin-logo-mark">
            <Zap size={14} strokeWidth={2.5} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="admin-logo-name">WorkSyncPro</div>
            <div className="admin-logo-badge">Platform</div>
          </div>
          <button
            className="admin-sidebar-close lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Nav */}
        <nav className="admin-nav">
          <div className="admin-nav-section">Navigation</div>
          {navItems.map(({ href, label, icon: Icon, flagship }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setSidebarOpen(false)}
                className={`admin-nav-item${active ? ' active' : ''}${flagship ? ' admin-nav-flagship' : ''}`}
              >
                <Icon size={16} strokeWidth={active ? 2 : 1.75} />
                <div className="admin-nav-item-body">
                  <span className="admin-nav-item-label">{label}</span>
                  {flagship && (
                    <span className="admin-flagship-chip" aria-label="Flagship product area">
                      Flagship
                    </span>
                  )}
                </div>
                {active && <ChevronRight size={12} className="admin-nav-chevron" />}
              </Link>
            );
          })}
        </nav>

        {/* User */}
        <div className="admin-sidebar-user">
          <div className="admin-user-avatar">
            {getInitials(admin?.name || admin?.email || 'AD')}
          </div>
          <div className="admin-user-info">
            <div className="admin-user-name">{admin?.name || 'Admin'}</div>
            <div className="admin-user-email">{admin?.email}</div>
          </div>
          <button onClick={logout} className="admin-logout-btn" title="Sign out">
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="admin-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="admin-main">
        {/* Topbar */}
        <header className="admin-topbar">
          <button
            className="admin-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
          >
            <Menu size={18} />
          </button>

          <div className="admin-breadcrumb">
            <span className="admin-breadcrumb-root">Platform</span>
            {currentNav && (
              <>
                <ChevronRight size={12} className="admin-breadcrumb-sep" />
                <span className="admin-breadcrumb-current">{currentNav.label}</span>
              </>
            )}
          </div>

          <div className="admin-topbar-right">
            <div className="admin-topbar-pill">
              <span className="admin-live-dot" />
              Live
            </div>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
