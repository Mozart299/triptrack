'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ListChecks,
  Plane,
  User as UserIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/journeys', label: 'Journeys', icon: Plane },
  { href: '/activities', label: 'Activities', icon: ListChecks },
  { href: '/profile', label: 'Profile', icon: UserIcon },
];

/** Bottom tab bar for phones; desktop uses the sidebar instead. */
export default function MobileTabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed right-0 bottom-0 left-0 z-50 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <div className="grid grid-cols-4 gap-1 p-2">
        {TABS.map((tab) => {
          const active =
            pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-[56px] flex-col items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors',
                active
                  ? 'bg-secondary text-primary'
                  : 'hover:bg-muted hover:text-foreground',
              )}
            >
              <tab.icon className="mb-1 size-5" />
              <span className="text-xs font-medium">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
