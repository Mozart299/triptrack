'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { User } from '@supabase/supabase-js';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Plane,
  User as UserIcon,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

interface NavigationProps {
  user: User;
}

export default function Navigation({ user }: NavigationProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const displayName = user.user_metadata?.full_name || 'Traveler';
  const initial = (displayName[0] || user.email?.[0] || '?').toUpperCase();

  const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/journeys', label: 'Journeys', icon: Plane },
    { href: '/activities', label: 'Activities', icon: MapPin },
    { href: '/profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <>
      {/* Desktop Navigation */}
      <nav className="sticky top-0 z-50 hidden border-b bg-background/85 backdrop-blur md:block">
        <div className="container-app">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-8">
              <Link
                href="/dashboard"
                className="flex items-center gap-2 text-lg font-semibold text-foreground"
              >
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Plane className="size-4" />
                </span>
                TripTrack
              </Link>
              <div className="flex items-center gap-1">
                {navItems
                  .filter((item) => item.href !== '/profile')
                  .map((item) => (
                    <Button
                      key={item.href}
                      asChild
                      variant={pathname === item.href ? 'secondary' : 'ghost'}
                      size="lg"
                    >
                      <Link
                        href={item.href}
                        className={cn(pathname === item.href && 'text-primary')}
                      >
                        <item.icon className="size-4" />
                        {item.label}
                      </Link>
                    </Button>
                  ))}
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-11 gap-2 pr-2 pl-1"
                  aria-label="Account menu"
                >
                  <Avatar className="size-8">
                    <AvatarFallback className="text-xs font-semibold">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <span className="max-w-40 truncate text-sm font-medium">
                    {displayName}
                  </span>
                  <ChevronDown className="size-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="truncate text-sm font-medium text-foreground">
                    {displayName}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <UserIcon />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={handleSignOut}>
                  <LogOut />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation */}
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-4 gap-1 p-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex min-h-[56px] flex-col items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors',
                pathname === item.href
                  ? 'bg-secondary text-primary'
                  : 'hover:bg-muted hover:text-foreground',
              )}
            >
              <item.icon className="mb-1 size-5" />
              <span className="text-xs font-medium">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
