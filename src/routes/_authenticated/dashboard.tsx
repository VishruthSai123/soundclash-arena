import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth, useProfile } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BarChart3, TrendingUp, Users, PlayCircle, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Creator Dashboard — SoundClash" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile(user?.id);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["creator-stats", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      // Fetch total plays directly from profile
      const totalPlays = profile?.total_plays ?? 0;
      
      // Fetch recent tracks to show individual stats
      const { data: tracks } = await supabase
        .from("tracks")
        .select("id, title, plays_count, likes_count, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(5);

      // Fetch active battles
      const { data: battles } = await supabase
        .from("battles")
        .select("id, status, winner_id")
        .or(`challenger_id.eq.${user!.id},opponent_id.eq.${user!.id}`);
      
      const activeBattles = battles?.filter(b => b.status === "live").length ?? 0;
      const wonBattles = battles?.filter(b => b.status === "ended" && b.winner_id === profile?.username).length ?? 0;

      return {
        totalPlays,
        followers: profile?.followers_count ?? 0,
        activeBattles,
        wonBattles,
        recentTracks: tracks ?? []
      };
    }
  });

  if (profileLoading || statsLoading) {
    return (
      <AppShell>
        <div className="flex-1 flex items-center justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  if (!profile) return null;

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-8">
          <BarChart3 className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-display font-bold">Creator Dashboard</h1>
        </div>

        {/* Top Level Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard title="Total Plays" value={stats?.totalPlays.toLocaleString() ?? "0"} icon={PlayCircle} />
          <StatCard title="Followers" value={stats?.followers.toLocaleString() ?? "0"} icon={Users} />
          <StatCard title="Active Battles" value={stats?.activeBattles.toString() ?? "0"} icon={TrendingUp} textClass="text-accent" />
          <StatCard title="Battles Won" value={stats?.wonBattles.toString() ?? "0"} icon={TrendingUp} textClass="text-primary" />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <section className="bg-surface border border-border rounded-xl p-6 shadow-sm">
              <h2 className="text-xl font-bold mb-4">Recent Tracks Performance</h2>
              
              {stats?.recentTracks && stats.recentTracks.length > 0 ? (
                <div className="space-y-4">
                  {stats.recentTracks.map(track => (
                    <div key={track.id} className="p-4 rounded-lg bg-surface-elevated border border-border flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{track.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">Uploaded {new Date(track.created_at).toLocaleDateString()}</p>
                      </div>
                      <div className="flex items-center gap-6 text-sm font-semibold">
                        <div className="text-right">
                          <p>{track.plays_count.toLocaleString()}</p>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Plays</p>
                        </div>
                        <div className="text-right">
                          <p>{track.likes_count.toLocaleString()}</p>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Likes</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-32 flex items-center justify-center text-muted-foreground text-sm border border-dashed border-border rounded-lg">
                  Upload a track to see performance metrics.
                </div>
              )}
            </section>
          </div>

          <div className="space-y-6">
            <section className="bg-surface border border-border rounded-xl p-6 shadow-sm">
              <h2 className="text-lg font-bold mb-4">Growth Tips</h2>
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
                  <h3 className="font-semibold text-sm text-primary mb-1">Enter a Battle</h3>
                  <p className="text-xs text-foreground/80">Tracks in active battles receive 40% more visibility on the Discover page. Challenge a rival today.</p>
                </div>
                <div className="p-4 rounded-lg bg-accent/10 border border-accent/20">
                  <h3 className="font-semibold text-sm text-accent mb-1">Engage with Comments</h3>
                  <p className="text-xs text-foreground/80">Creators who reply to their top comments see a 25% increase in follower retention.</p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function StatCard({ title, value, icon: Icon, textClass = "" }: { title: string, value: string, icon: any, textClass?: string }) {
  return (
    <div className="bg-surface border border-border rounded-xl p-6 shadow-sm">
      <div className="flex items-center gap-3 text-muted-foreground mb-3">
        <Icon className="h-5 w-5" />
        <span className="text-sm font-medium">{title}</span>
      </div>
      <p className={`text-3xl font-bold ${textClass}`}>{value}</p>
    </div>
  );
}
