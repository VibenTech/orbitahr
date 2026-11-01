'use client';

import { usePathname } from 'next/navigation';
import { Shell } from '@/components/shell';
import { ThemeSwitcher } from '@/components/theme/theme-switcher';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isWebsiteCms = pathname.startsWith('/website-cms');

  if (pathname === '/login') return <>{children}<ThemeSwitcher /></>;
  return <><Shell>{children}</Shell>{!isWebsiteCms && <ThemeSwitcher />}</>;
}
