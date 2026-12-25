import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import AppSidebar, {
  type SidebarTrip,
  type TripStatus,
} from '@/components/layout/AppSidebar';
import MobileTabBar from '@/components/layout/MobileTabBar';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { createClient } from '@/lib/supabase/server';
import { getJourneyTiming } from '@/lib/trip-dates';

const STATUS_ORDER: Record<TripStatus, number> = {
  active: 0,
  upcoming: 1,
  past: 2,
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [{ data: journeys }, { data: profile }, cookieStore] =
    await Promise.all([
      supabase
        .from('journeys')
        .select('id, title, start_date, end_date, timezone')
        .order('start_date', { ascending: true }),
      supabase.from('profiles').select('full_name').eq('id', user.id).single(),
      cookies(),
    ]);

  // Happening now first, then upcoming (soonest first), then past (latest first).
  const trips: SidebarTrip[] = (journeys ?? [])
    .map((j) => {
      const { isActive, isCompleted } = getJourneyTiming(j);
      const status: TripStatus = isActive
        ? 'active'
        : isCompleted
          ? 'past'
          : 'upcoming';
      return { id: j.id, title: j.title, status, start: j.start_date };
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        (a.status === 'past'
          ? b.start.localeCompare(a.start)
          : a.start.localeCompare(b.start)),
    )
    .map(({ id, title, status }) => ({ id, title, status }));

  const sidebarOpen = cookieStore.get('sidebar_state')?.value !== 'false';

  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      <AppSidebar
        user={{
          email: user.email,
          user_metadata: {
            ...user.user_metadata,
            full_name: profile?.full_name || user.user_metadata?.full_name,
          },
        }}
        trips={trips}
      />
      <SidebarInset>
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1 size-9" />
          <span className="text-sm font-semibold md:hidden">TripTrack</span>
        </header>
        <main className="pb-24 md:pb-0">{children}</main>
      </SidebarInset>
      <MobileTabBar />
    </SidebarProvider>
  );
}
