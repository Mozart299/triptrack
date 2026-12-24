'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import {
  ChevronsUpDown,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Plane,
  Plus,
  User as UserIcon,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';

export type TripStatus = 'active' | 'upcoming' | 'past';

export interface SidebarTrip {
  id: string;
  title: string;
  status: TripStatus;
}

const STATUS_DOT: Record<TripStatus, string> = {
  active: 'bg-emerald-500',
  upcoming: 'bg-primary',
  past: 'bg-muted-foreground/40',
};

const STATUS_LABEL: Record<TripStatus, string> = {
  active: 'Happening now',
  upcoming: 'Upcoming',
  past: 'Past trip',
};

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/journeys', label: 'Journeys', icon: Plane },
  { href: '/activities', label: 'Activities', icon: ListChecks },
];

interface AppSidebarProps {
  user: Pick<User, 'email' | 'user_metadata'>;
  trips: SidebarTrip[];
}

export default function AppSidebar({ user, trips }: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isMobile, setOpenMobile } = useSidebar();
  const displayName = user.user_metadata?.full_name || 'Traveler';
  const initial = (displayName[0] || user.email?.[0] || '?').toUpperCase();

  // Close the mobile drawer after choosing a destination.
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  const handleSignOut = async () => {
    await createClient().auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" tooltip="TripTrack">
              <Link href="/dashboard" onClick={closeOnMobile}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Plane className="size-4" />
                </span>
                <span className="text-base font-semibold">TripTrack</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.href}
                    tooltip={item.label}
                  >
                    <Link href={item.href} onClick={closeOnMobile}>
                      <item.icon />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupLabel>Your trips</SidebarGroupLabel>
          <SidebarGroupAction asChild title="New trip">
            <Link href="/journeys/new" onClick={closeOnMobile}>
              <Plus />
              <span className="sr-only">New trip</span>
            </Link>
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu>
              {trips.length === 0 && (
                <p className="px-2 py-1 text-xs text-muted-foreground">
                  No trips yet
                </p>
              )}
              {trips.map((trip) => (
                <SidebarMenuItem key={trip.id}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname.startsWith(`/journeys/${trip.id}`)}
                  >
                    <Link href={`/journeys/${trip.id}`} onClick={closeOnMobile}>
                      <span
                        className={cn(
                          'size-2 shrink-0 rounded-full',
                          STATUS_DOT[trip.status],
                        )}
                        title={STATUS_LABEL[trip.status]}
                      />
                      <span className="truncate">{trip.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  tooltip={displayName}
                  className="data-[state=open]:bg-sidebar-accent"
                >
                  <Avatar className="size-8">
                    <AvatarFallback className="text-xs font-semibold">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <span className="grid min-w-0 flex-1 text-left leading-tight">
                    <span className="truncate text-sm font-medium">
                      {displayName}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </span>
                  <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side={isMobile ? 'top' : 'right'}
                align="end"
                className="w-56"
              >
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
                  <Link href="/profile" onClick={closeOnMobile}>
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
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
