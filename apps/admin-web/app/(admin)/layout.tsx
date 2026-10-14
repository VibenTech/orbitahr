'use client';

import { usePathname } from 'next/navigation';
import { Shell } from '@/components/shell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === '/login') return children;
  return <Shell>{children}</Shell>;
}
