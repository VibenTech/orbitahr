'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Globe2, Image, PanelsTopLeft, Palette, PanelTop } from 'lucide-react';

const items = [
  { href: '/website-cms', label: 'Pages', icon: PanelsTopLeft, exact: true },
  { href: '/website-cms/theme', label: 'Design & theme', icon: Palette },
  { href: '/website-cms/site-chrome', label: 'Header & footer', icon: PanelTop },
  { href: '/website-cms/blog', label: 'Blog', icon: FileText },
  { href: '/website-cms/media', label: 'Media', icon: Image },
  { href: '/website-cms/publishing', label: 'Publishing', icon: FileText },
  { href: '/website-cms/search', label: 'Search & crawlers', icon: Globe2 },
];

export function CmsWorkspaceNav() {
  const pathname = usePathname();
  return <nav className="cms-workspace-tabs" aria-label="Website content tools">{items.map(({ href, label, icon: Icon, exact }) => {
    const active = exact ? pathname === href : pathname.startsWith(href);
    return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`cms-workspace-tab${active ? ' active' : ''}`}><Icon size={15} />{label}</Link>;
  })}</nav>;
}
