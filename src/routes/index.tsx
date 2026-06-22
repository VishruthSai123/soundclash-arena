import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/layout/AppShell";
import { TrackCard, type TrackCardData } from "@/components/TrackCard";
import { Swords, TrendingUp, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SoundClash — Home" },
      { name: "description", content: "Stream new music, follow creators, and watch live battles on SoundClash." },
    ],
  }),
  component: Home,
});

async function fetchTracks(orderBy: "plays_count" | "created_at" | "likes_count", pageParam = 0) {
  const { data } = await supabase
    .from("tracks")
    .select("id,title,cover_url,plays_count,likes_count,duration_seconds,user_id,profiles!tracks_user_id_fkey(username,display_name,avatar_url,verified)")
    .eq("is_public", true)
    .order(orderBy, { ascending: false })
    .range(pageParam * 20, (pageParam + 1) * 20 - 1);
  return (data ?? []).map((t: any) => ({
    id: t.id, title: t.title, cover_url: t.cover_url, plays_count: t.plays_count,
    likes_count: t.likes_count, duration_seconds: t.duration_seconds,
    user: { username: t.profiles?.username, display_name: t.profiles?.display_name, avatar_url: t.profiles?.avatar_url },
  })) as TrackCardData[];
}

function Home() {
  const trending = useInfiniteQuery({ 
    queryKey: ["tracks", "trending"], 
    queryFn: ({ pageParam }) => fetchTracks("plays_count", pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => lastPage.length === 20 ? allPages.length : undefined
  });
  const newReleases = useInfiniteQuery({ 
    queryKey: ["tracks", "new"], 
    queryFn: ({ pageParam }) => fetchTracks("created_at", pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => lastPage.length === 20 ? allPages.length : undefined
  });
  const liked = useInfiniteQuery({ 
    queryKey: ["tracks", "liked"], 
    queryFn: ({ pageParam }) => fetchTracks("likes_count", pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => lastPage.length === 20 ? allPages.length : undefined
  });

  const trendingTracks = trending.data?.pages?.flat() ?? [];
  const isEmpty = !trending.isLoading && trendingTracks.length === 0;

  return (
    <AppShell>
      <div className="px-4 lg:px-8 py-6 max-w-7xl mx-auto">
        {isEmpty ? <EmptyHero /> : null}

        <Section title="Trending now" icon={TrendingUp} query={trending} />
        <Section title="New releases" icon={Sparkles} query={newReleases} />
        <Section title="Most liked" icon={Swords} query={liked} />
      </div>
    </AppShell>
  );
}

function Section({ title, icon: Icon, query }: { title: string; icon: any; query: any }) {
  const tracks = query.data?.pages?.flat() ?? [];
  if (!query.isLoading && tracks.length === 0) return null;
  return (
    <section className="mb-12">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-display font-bold flex items-center gap-2"><Icon className="h-5 w-5 text-primary" /> {title}</h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {query.isLoading
          ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="card-surface p-3"><div className="aspect-square bg-surface-elevated rounded-lg animate-pulse" /><div className="h-3 mt-3 w-3/4 bg-surface-elevated rounded animate-pulse" /><div className="h-3 mt-2 w-1/2 bg-surface-elevated rounded animate-pulse" /></div>)
          : tracks.map((t: TrackCardData) => <TrackCard key={t.id} track={t} contextTracks={tracks} />)}
      </div>
      <InfiniteScrollTrigger onIntersect={() => query.fetchNextPage()} hasMore={!!query.hasNextPage} isLoading={query.isFetchingNextPage} />
    </section>
  );
}

function InfiniteScrollTrigger({ onIntersect, hasMore, isLoading }: { onIntersect: () => void, hasMore: boolean, isLoading: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!ref.current || !hasMore || isLoading) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        onIntersect();
      }
    }, { threshold: 0.1, rootMargin: '400px' });
    
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [hasMore, isLoading, onIntersect]);

  if (!hasMore) return null;
  return <div ref={ref} className="h-10 w-full flex items-center justify-center mt-6">{isLoading && <div className="h-5 w-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />}</div>;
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
