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
  const isProfilePage = pathname.startsWith("/u/");

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-border bg-background sticky top-0 h-screen">
        <div className="p-6">
          <Link to="/" className="flex items-center gap-1.5">
            <img src="/logo.png" alt="Soniq Logo" className="h-9 w-9 object-contain" />
            <span className="text-3xl font-instagram font-normal tracking-wide">Soniq</span>
          </Link>
        </div>
        <nav className="px-3 flex-1 space-y-1">
          {NAV.map(({ to, label, icon: Icon, authed }) => {
            if (authed && !user) return null;
            const active = pathname === to || (to !== "/" && pathname.startsWith(to));
            const isNotifications = to === "/notifications";
            return (
              <Link key={to} to={to} className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all relative overflow-hidden ${active ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                {!active && <div className="absolute inset-0 bg-surface/50 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-out rounded-xl pointer-events-none" />}
                <div className="relative z-10">
                  <Icon className={`h-6 w-6 transition-all duration-300 ease-out ${!active && "group-hover:scale-110 group-hover:rotate-3 group-hover:text-primary"}`} strokeWidth={active ? 2.5 : 2} fill={active ? "currentColor" : "none"} />
                  {isNotifications && unreadCount > 0 && (
                    <div className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center border-2 border-background">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </div>
                  )}
                </div>
                <span className="relative z-10">{label}</span>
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
        <header className={`lg:hidden z-50 transition-colors ${isProfilePage ? 'fixed top-0 inset-x-0 bg-gradient-to-b from-black/60 to-transparent text-white border-transparent pointer-events-none' : 'sticky top-0 bg-background border-b border-border'}`}>
          <div className="flex items-center justify-between px-4 h-14 pointer-events-auto">
            <Link to="/" className="flex items-center gap-1.5 drop-shadow-md">
              <img src="/logo.png" alt="Soniq Logo" className="h-7 w-7 object-contain" />
              <span className="text-2xl font-instagram font-normal tracking-wide">Soniq</span>
            </Link>
            <div className="flex items-center gap-2 drop-shadow-md">
              <Link to="/discover" className="p-2 rounded-full hover:bg-black/20"><Search className="h-5 w-5" /></Link>
              {user && (
                <>
                  <Link to="/notifications" className="p-2 rounded-full hover:bg-black/20 relative">
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                      <div className="absolute top-1 right-1.5 h-3.5 min-w-3.5 px-1 rounded-full bg-red-500 text-[9px] font-bold text-white flex items-center justify-center border-2 border-background">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </div>
                    )}
                  </Link>
                  <button onClick={signOut} className="p-2 rounded-full hover:bg-black/20 text-red-500" title="Sign Out">
                    <LogOut className="h-5 w-5" />
                  </button>
                </>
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
            { to: user ? (profile?.username ? `/u/${profile.username}` : pathname) : "/auth", icon: User, label: "Me" },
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
