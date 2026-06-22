import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Avatar } from "@/components/layout/AppShell";
import { TrackRow, type TrackCardData } from "@/components/TrackCard";

export const Route = createFileRoute("/discover")({
  head: () => ({ meta: [{ title: "Discover — SoundClash" }, { name: "description", content: "Search tracks and artists across SoundClash." }] }),
  component: Discover,
});

function Discover() {
  const [q, setQ] = useState("");

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["search", q],
    queryFn: async ({ pageParam = 0 }) => {
      if (!q.trim()) {
        const { data: tracks } = await supabase
          .from("tracks").select("id,title,cover_url,plays_count,likes_count,duration_seconds,profiles!tracks_user_id_fkey(username,display_name,avatar_url,verified)")
          .eq("is_public", true).order("plays_count", { ascending: false })
          .range(pageParam * 20, (pageParam + 1) * 20 - 1);
        return { tracks: tracks ?? [], artists: [] };
      }
      const [{ data: tracks }, { data: artists }] = await Promise.all([
        supabase.from("tracks").select("id,title,cover_url,plays_count,likes_count,duration_seconds,profiles!tracks_user_id_fkey(username,display_name,avatar_url,verified)").ilike("title", `%${q}%`).eq("is_public", true)
          .range(pageParam * 20, (pageParam + 1) * 20 - 1),
        pageParam === 0 ? supabase.from("profiles").select("id,username,display_name,avatar_url,verified,followers_count,bio").or(`username.ilike.%${q}%,display_name.ilike.%${q}%`).limit(12) : Promise.resolve({ data: [] }),
      ]);
      return { tracks: tracks ?? [], artists: artists ?? [] };
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => lastPage.tracks.length === 20 ? allPages.length : undefined
  });

  const allTracksData = data?.pages.flatMap(p => p.tracks) ?? [];
  const artists = data?.pages[0]?.artists ?? [];

  const tracks: TrackCardData[] = allTracksData.map((t: any) => ({
    id: t.id, title: t.title, cover_url: t.cover_url, plays_count: t.plays_count,
    likes_count: t.likes_count, duration_seconds: t.duration_seconds,
    user: { username: t.profiles?.username, display_name: t.profiles?.display_name, avatar_url: t.profiles?.avatar_url },
  }));

  return (
    <AppShell>
      <div className="px-4 lg:px-8 py-6 max-w-5xl mx-auto">
        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tracks and artists"
            className="w-full rounded-full bg-surface border border-border pl-12 pr-4 py-3.5 text-sm outline-none focus:border-primary" />
        </div>

        {artists.length > 0 && (
          <section className="mb-10">
            <h2 className="text-lg font-display font-bold mb-4">Artists</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {artists.map((a: any) => (
                <Link key={a.id} to="/u/$username" params={{ username: a.username }} className="card-surface p-4 text-center hover-lift">
                  <div className="flex justify-center"><Avatar url={a.avatar_url} fallback={a.display_name ?? a.username} size="lg" /></div>
                  <p className="mt-3 font-semibold text-sm truncate">{a.display_name ?? a.username}</p>
                  <p className="text-xs text-muted-foreground">@{a.username} · {a.followers_count} followers</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="text-lg font-display font-bold mb-4">{q ? "Tracks" : "Trending tracks"}</h2>
          <div className="card-surface p-2">
            {isLoading
              ? <p className="p-6 text-sm text-muted-foreground">Searching...</p>
              : tracks.length === 0
                ? <p className="p-6 text-sm text-muted-foreground">No tracks found</p>
                : tracks.map((t, i) => <TrackRow key={t.id} track={t} index={i} contextTracks={tracks} />)
            }
          </div>
          <InfiniteScrollTrigger onIntersect={() => fetchNextPage()} hasMore={!!hasNextPage} isLoading={isFetchingNextPage} />
        </section>
      </div>
    </AppShell>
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
