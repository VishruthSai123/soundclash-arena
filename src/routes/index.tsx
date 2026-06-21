import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/layout/AppShell";
import { TrackCard, type TrackCardData } from "@/components/TrackCard";
import { Swords, TrendingUp, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SoundClash — Home" },
      { name: "description", content: "Stream new music, follow creators, and watch live battles on SoundClash." },
    ],
  }),
  component: Home,
});

async function fetchTracks(orderBy: "plays_count" | "created_at" | "likes_count", limit = 12) {
  const { data } = await supabase
    .from("tracks")
    .select("id,title,cover_url,plays_count,likes_count,duration_seconds,user_id,profiles!tracks_user_id_fkey(username,display_name,avatar_url)")
    .eq("is_public", true)
    .order(orderBy, { ascending: false })
    .limit(limit);
  return (data ?? []).map((t: any) => ({
    id: t.id, title: t.title, cover_url: t.cover_url, plays_count: t.plays_count,
    likes_count: t.likes_count, duration_seconds: t.duration_seconds,
    user: { username: t.profiles?.username, display_name: t.profiles?.display_name, avatar_url: t.profiles?.avatar_url },
  })) as TrackCardData[];
}

function Home() {
  const trending = useQuery({ queryKey: ["tracks", "trending"], queryFn: () => fetchTracks("plays_count") });
  const newReleases = useQuery({ queryKey: ["tracks", "new"], queryFn: () => fetchTracks("created_at") });
  const liked = useQuery({ queryKey: ["tracks", "liked"], queryFn: () => fetchTracks("likes_count") });

  const isEmpty = !trending.isLoading && (trending.data?.length ?? 0) === 0;

  return (
    <AppShell>
      <div className="px-4 lg:px-8 py-6 max-w-7xl mx-auto">
        {isEmpty ? <EmptyHero /> : null}

        <Section title="Trending now" icon={TrendingUp} loading={trending.isLoading} tracks={trending.data} />
        <Section title="New releases" icon={Sparkles} loading={newReleases.isLoading} tracks={newReleases.data} />
        <Section title="Most liked" icon={Swords} loading={liked.isLoading} tracks={liked.data} />
      </div>
    </AppShell>
  );
}

function Section({ title, icon: Icon, loading, tracks }: { title: string; icon: any; loading: boolean; tracks?: TrackCardData[] }) {
  if (!loading && (!tracks || tracks.length === 0)) return null;
  return (
    <section className="mb-12">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-display font-bold flex items-center gap-2"><Icon className="h-5 w-5 text-primary" /> {title}</h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="card-surface p-3"><div className="aspect-square bg-surface-elevated rounded-lg animate-pulse" /><div className="h-3 mt-3 w-3/4 bg-surface-elevated rounded animate-pulse" /><div className="h-3 mt-2 w-1/2 bg-surface-elevated rounded animate-pulse" /></div>)
          : tracks!.map((t) => <TrackCard key={t.id} track={t} />)}
      </div>
    </section>
  );
}

function EmptyHero() {
  return (
    <div className="card-surface p-8 md:p-12 mb-10 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/15 grid place-items-center"><Swords className="h-7 w-7 text-primary" /></div>
      <h1 className="mt-6 text-3xl md:text-4xl font-display font-bold tracking-tight">Welcome to SoundClash</h1>
      <p className="mt-3 text-muted-foreground max-w-md mx-auto">Upload your first track, follow other artists, and challenge them to head-to-head battles.</p>
      <div className="mt-8 flex flex-wrap gap-3 justify-center">
        <Link to="/upload" className="rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">Upload your first track</Link>
        <Link to="/discover" className="rounded-full border border-border px-6 py-3 text-sm font-semibold">Discover artists</Link>
      </div>
    </div>
  );
}
