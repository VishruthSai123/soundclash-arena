import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Compass, Swords, Upload, Bell, User, LogOut, Search, BarChart3 } from "lucide-react";
import { useAuth, useProfile, signOut } from "@/lib/auth";
import { useNotifications } from "@/hooks/useNotifications";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/discover", label: "Discover", icon: Compass },
  { to: "/battles", label: "Battles", icon: Swords },
  { to: "/upload", label: "Upload", icon: Upload, authed: true },
  { to: "/dashboard", label: "Dashboard", icon: BarChart3, authed: true },
  { to: "/notifications", label: "Notifications", icon: Bell, authed: true },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useProfile(user?.id);
  const { unreadCount } = useNotifications();
  const loading = authLoading || (!!user && profileLoading);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-border bg-background sticky top-0 h-screen">
        <div className="p-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-primary grid place-items-center text-primary-foreground font-bold">S</div>
            <span className="text-lg font-display font-bold tracking-tight">SoundClash</span>
          </Link>
        </div>
        <nav className="px-3 flex-1 space-y-1">
          {NAV.map(({ to, label, icon: Icon, authed }) => {
            if (authed && !user) return null;
            const active = pathname === to || (to !== "/" && pathname.startsWith(to));
            const isNotifications = to === "/notifications";
            return (
              <Link key={to} to={to} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-colors relative ${active ? "bg-surface text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-surface/50"}`}>
                <div className="relative">
                  <Icon className="h-6 w-6" strokeWidth={active ? 2.5 : 2} fill={active ? "currentColor" : "none"} />
                  {isNotifications && unreadCount > 0 && (
                    <div className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center border-2 border-background">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </div>
                  )}
                </div>
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-border min-h-[60px]">
          {loading ? null : user && profile ? (
            <div className="flex items-center gap-3 p-2 rounded-xl">
              <Link to="/u/$username" params={{ username: profile.username ?? "" }} className="flex items-center gap-3 flex-1 min-w-0">
                <Avatar url={profile.avatar_url} fallback={profile.display_name ?? profile.username ?? "?"} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{profile.display_name ?? profile.username}</p>
                  <p className="text-xs text-muted-foreground truncate">@{profile.username}</p>
                </div>
              </Link>
              <button onClick={signOut} className="p-2 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground"><LogOut className="h-4 w-4" /></button>
            </div>
          ) : (
            <Link to="/auth" className="block rounded-full bg-primary py-2.5 text-center text-sm font-semibold text-primary-foreground">Sign in</Link>
          )}
        </div>
      </aside>

      <main className="flex-1 min-w-0 pb-40 lg:pb-24">
        {/* Top bar mobile */}
        <header className="lg:hidden sticky top-0 z-50 bg-background border-b border-border">
          <div className="flex items-center justify-between px-4 h-14">
            <Link to="/" className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-primary grid place-items-center text-primary-foreground font-bold text-sm">S</div>
              <span className="font-display font-bold">SoundClash</span>
            </Link>
            <div className="flex items-center gap-2">
              <Link to="/discover" className="p-2 rounded-full hover:bg-surface"><Search className="h-5 w-5" /></Link>
              {user && (
                <Link to="/notifications" className="p-2 rounded-full hover:bg-surface relative">
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <div className="absolute top-1 right-1.5 h-3.5 min-w-3.5 px-1 rounded-full bg-red-500 text-[9px] font-bold text-white flex items-center justify-center border-2 border-background">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </div>
                  )}
                </Link>
              )}
            </div>
          </div>
        </header>

        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-background border-t border-border">
        <div className="grid grid-cols-5 h-16">
          {[
            { to: "/", icon: Home, label: "Home" },
            { to: "/discover", icon: Compass, label: "Discover" },
            { to: "/upload", icon: Upload, label: "Upload" },
            { to: "/battles", icon: Swords, label: "Battles" },
            { to: profile?.username ? `/u/${profile.username}` : "/auth", icon: User, label: "Me" },
          ].map(({ to, icon: Icon, label }) => {
            const active = pathname === to;
            return (
              <Link key={label} to={to} className={`flex flex-col items-center justify-center gap-1 ${active ? "text-foreground" : "text-muted-foreground hover:text-foreground transition-colors"}`}>
                <Icon className="h-6 w-6" strokeWidth={active ? 2.5 : 2} fill={active ? "currentColor" : "none"} />
                <span className="text-[10px] font-medium">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function Avatar({ url, fallback, size = "md" }: { url?: string | null; fallback: string; size?: "sm" | "md" | "lg" | "xl" }) {
  const dim = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-lg", xl: "h-28 w-28 text-2xl" }[size];
  return (
    <div className={`${dim} rounded-full bg-surface-elevated grid place-items-center overflow-hidden shrink-0 font-semibold`}>
      {url ? <img src={url} className="w-full h-full object-cover" alt="" /> : <span>{fallback?.slice(0, 1).toUpperCase()}</span>}
    </div>
  );
}
