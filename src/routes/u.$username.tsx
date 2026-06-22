import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Avatar } from "@/components/layout/AppShell";
import { TrackCard, type TrackCardData } from "@/components/TrackCard";
import { BadgeCheck, Share2, Calendar, LogOut } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { signOut } from "@/lib/auth";

export const Route = createFileRoute("/u/$username")({
  head: ({ params }) => ({
    meta: [
      { title: `@${params.username} — Soniq` },
      { name: "description", content: `Listen to @${params.username} on Soniq.` },
      { property: "og:title", content: `@${params.username} — Soniq` },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { username } = Route.useParams();
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [tab, setTab] = useState<"released" | "popular" | "reposts" | "about">("released");

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setViewerId(data.user?.id ?? null)); }, []);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", username],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").ilike("username", username).maybeSingle();
      if (!data) throw notFound();
      return data;
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: tracksData, fetchNextPage: fetchNextTracks, hasNextPage: hasNextTracks, isFetchingNextPage: isFetchingNextTracks } = useInfiniteQuery({
    enabled: !!profile?.id && tab === "released",
    queryKey: ["profile-tracks", profile?.id],
    queryFn: async ({ pageParam = 0 }) => {
      const { data } = await supabase.from("tracks").select("id,title,cover_url,plays_count,likes_count,duration_seconds")
        .eq("user_id", profile!.id).eq("is_public", true).order("created_at", { ascending: false })
        .range(pageParam * 20, (pageParam + 1) * 20 - 1);
      return (data ?? []).map((t: any) => ({ ...t, user: { username: profile!.username, display_name: profile!.display_name, avatar_url: profile!.avatar_url } })) as TrackCardData[];
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => lastPage.length === 20 ? allPages.length : undefined,
    staleTime: 1000 * 60 * 5,
  });

  const { data: popularTracksData, fetchNextPage: fetchNextPopular, hasNextPage: hasNextPopular, isFetchingNextPage: isFetchingNextPopular } = useInfiniteQuery({
    enabled: !!profile?.id && tab === "popular",
    queryKey: ["profile-popular-tracks", profile?.id],
    queryFn: async ({ pageParam = 0 }) => {
      const { data } = await supabase.from("tracks").select("id,title,cover_url,plays_count,likes_count,duration_seconds")
        .eq("user_id", profile!.id).eq("is_public", true).order("plays_count", { ascending: false })
        .range(pageParam * 20, (pageParam + 1) * 20 - 1);
      return (data ?? []).map((t: any) => ({ ...t, user: { username: profile!.username, display_name: profile!.display_name, avatar_url: profile!.avatar_url } })) as TrackCardData[];
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => lastPage.length === 20 ? allPages.length : undefined,
    staleTime: 1000 * 60 * 5,
  });

  const { data: repostsData, fetchNextPage: fetchNextReposts, hasNextPage: hasNextReposts, isFetchingNextPage: isFetchingNextReposts } = useInfiniteQuery({
    enabled: !!profile?.id && tab === "reposts",
    queryKey: ["profile-reposts", profile?.id],
    queryFn: async ({ pageParam = 0 }) => {
      const { data } = await supabase.from("reposts")
        .select("track_id, tracks!reposts_track_id_fkey(id,title,cover_url,plays_count,likes_count,duration_seconds,profiles!tracks_user_id_fkey(username,display_name,avatar_url,verified))")
        .eq("user_id", profile!.id)
        .order("created_at", { ascending: false })
        .range(pageParam * 20, (pageParam + 1) * 20 - 1);
      
      return (data ?? []).map((r: any) => {
        const t = r.tracks;
        if (!t) return null;
        return {
          id: t.id, title: t.title, cover_url: t.cover_url, plays_count: t.plays_count, likes_count: t.likes_count, duration_seconds: t.duration_seconds,
          user: { username: t.profiles?.username, display_name: t.profiles?.display_name, avatar_url: t.profiles?.avatar_url }
        } as TrackCardData;
      }).filter(Boolean) as TrackCardData[];
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => lastPage.length === 20 ? allPages.length : undefined,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (!viewerId || !profile?.id || viewerId === profile.id) return;
    supabase.from("follows").select("follower_id").eq("follower_id", viewerId).eq("following_id", profile.id).maybeSingle()
      .then(({ data }) => setIsFollowing(!!data));
  }, [viewerId, profile?.id]);

  async function toggleFollow() {
    if (!viewerId || !profile?.id) return;
    if (isFollowing) {
      await supabase.from("follows").delete().eq("follower_id", viewerId).eq("following_id", profile.id);
      setIsFollowing(false);
    } else {
      await supabase.from("follows").insert({ follower_id: viewerId, following_id: profile.id });
      setIsFollowing(true);
    }
  }

  function share() {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Profile link copied");
  }

  if (isLoading) return <AppShell><div className="flex min-h-[50vh] items-center justify-center text-muted-foreground font-medium tracking-wide animate-pulse">Loading profile...</div></AppShell>;
  if (!profile) return <AppShell><div className="flex min-h-[50vh] items-center justify-center text-muted-foreground">User not found</div></AppShell>;

  const isSelf = viewerId === profile.id;

  const tracks = tracksData?.pages.flat() ?? [];
  const popularTracks = popularTracksData?.pages.flat() ?? [];
  const reposts = repostsData?.pages.flat() ?? [];

  return (
    <AppShell>
      <div className="relative">
        <div className="relative pt-24 pb-8 md:pt-40 md:pb-10 px-4 lg:px-8 overflow-hidden bg-background">
          {profile.cover_url ? (
            <img src={profile.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-b from-surface-elevated to-background" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
          <div className="relative z-10 max-w-5xl mx-auto flex flex-col md:flex-row md:items-end gap-6 md:gap-8">
            <div className="shrink-0 shadow-2xl rounded-full">
              <Avatar url={profile.avatar_url} fallback={profile.display_name ?? profile.username ?? "?"} size="xl" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold uppercase tracking-widest mb-1 md:mb-2 text-foreground/80">Profile</p>
              <div className="flex items-center gap-3">
                <h1 className="text-5xl md:text-7xl font-display font-black tracking-tighter truncate leading-none pb-1">{profile.display_name ?? profile.username ?? ""}</h1>
                {profile.verified && <BadgeCheck className="h-8 w-8 text-background fill-primary shrink-0" />}
              </div>
              <p className="text-sm text-muted-foreground mt-2 md:mt-3">@{profile.username}</p>
              
              <div className="mt-4 flex items-center gap-2 text-sm text-foreground/90 font-medium flex-wrap">
                <span>{profile.total_plays.toLocaleString()} Plays</span>
                <span className="text-muted-foreground">•</span>
                <span>{profile.followers_count.toLocaleString()} Followers</span>
                <span className="text-muted-foreground">•</span>
                <span>{profile.following_count.toLocaleString()} Following</span>
                <span className="text-muted-foreground">•</span>
                <span>{profile.total_likes.toLocaleString()} Likes</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 lg:px-8 max-w-5xl mx-auto mt-6 relative">
          <div className="flex items-center gap-4 mb-8">
            {isSelf ? (
              <>
                <Link to="/settings" className="px-6 py-2.5 rounded-full border border-border text-sm font-bold hover:bg-surface transition-colors">Edit Profile</Link>
                <Link to="/dashboard" className="px-6 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors">Dashboard</Link>
                <button onClick={signOut} className="p-2.5 rounded-full border border-red-500/50 text-red-500 hover:bg-red-500/10 transition-colors" title="Sign Out">
                  <LogOut className="h-5 w-5" />
                </button>
              </>
            ) : viewerId && (
              <button onClick={toggleFollow} className={`px-8 py-3 rounded-full text-sm font-bold tracking-wide transition-colors ${isFollowing ? "border border-muted-foreground text-foreground hover:border-foreground" : "bg-foreground text-background hover:scale-105"}`}>
                {isFollowing ? "Following" : "Follow"}
              </button>
            )}
            <button onClick={share} className="p-3 rounded-full border border-muted-foreground/50 text-muted-foreground hover:text-foreground hover:border-foreground transition-all">
              <Share2 className="h-5 w-5" />
            </button>
          </div>

          {profile.bio && <p className="mb-8 text-sm text-foreground/90 max-w-2xl leading-relaxed">{profile.bio}</p>}

          <div className="mt-12">
            <div className="flex items-center gap-6 border-b border-border mb-6">
              <TabButton active={tab === "released"} onClick={() => setTab("released")} label="Released" />
              <TabButton active={tab === "popular"} onClick={() => setTab("popular")} label="Popular" />
              <TabButton active={tab === "reposts"} onClick={() => setTab("reposts")} label="Reposts" />
              <TabButton active={tab === "about"} onClick={() => setTab("about")} label="About" />
            </div>

            {tab === "released" && (
              tracks && tracks.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {tracks.map((t) => <TrackCard key={t.id} track={t} contextTracks={tracks} />)}
                </div>
              ) : (
                <div className="card-surface p-12 text-center text-muted-foreground">No released tracks.</div>
              )
            )}
            {tab === "released" && <InfiniteScrollTrigger onIntersect={() => fetchNextTracks()} hasMore={!!hasNextTracks} isLoading={isFetchingNextTracks} />}

            {tab === "popular" && (
              popularTracks && popularTracks.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {popularTracks.map((t) => <TrackCard key={t.id} track={t} contextTracks={popularTracks} />)}
                </div>
              ) : (
                <div className="card-surface p-12 text-center text-muted-foreground">No tracks to show.</div>
              )
            )}
            {tab === "popular" && <InfiniteScrollTrigger onIntersect={() => fetchNextPopular()} hasMore={!!hasNextPopular} isLoading={isFetchingNextPopular} />}

            {tab === "reposts" && (
              reposts && reposts.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {reposts.map((t) => <TrackCard key={t.id} track={t} contextTracks={reposts} />)}
                </div>
              ) : (
                <div className="card-surface p-12 text-center text-muted-foreground">No reposts yet.</div>
              )
            )}
            {tab === "reposts" && <InfiniteScrollTrigger onIntersect={() => fetchNextReposts()} hasMore={!!hasNextReposts} isLoading={isFetchingNextReposts} />}

            {tab === "about" && (
              <div className="card-surface p-6 max-w-2xl">
                <h3 className="font-semibold text-lg mb-4">About {profile.display_name ?? profile.username}</h3>
                {profile.bio && <p className="mb-6 whitespace-pre-wrap text-foreground/90 leading-relaxed">{profile.bio}</p>}
                
                {profile.genres && profile.genres.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-sm font-semibold text-muted-foreground mb-3">Genres</h4>
                    <div className="flex flex-wrap gap-2">
                      {(profile.genres ?? []).map((g: string) => <span key={g} className="px-3 py-1 rounded-full bg-surface-elevated text-xs font-medium">{g}</span>)}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 text-sm text-muted-foreground mt-8 pt-6 border-t border-border">
                  <Calendar className="h-4 w-4" />
                  <span>Joined Soniq on {format(new Date(profile.created_at), "MMMM d, yyyy")}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-lg font-display font-bold">{value.toLocaleString()}</p>
      <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
    </div>
  );
}

function TabButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`pb-4 text-sm font-semibold border-b-2 transition-colors ${
        active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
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
