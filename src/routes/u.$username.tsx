import { createFileRoute, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Avatar } from "@/components/layout/AppShell";
import { TrackCard, type TrackCardData } from "@/components/TrackCard";
import { BadgeCheck, Share2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/u/$username")({
  head: ({ params }) => ({
    meta: [
      { title: `@${params.username} — SoundClash` },
      { name: "description", content: `Listen to @${params.username} on SoundClash.` },
      { property: "og:title", content: `@${params.username} — SoundClash` },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { username } = Route.useParams();
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setViewerId(data.user?.id ?? null)); }, []);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", username],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").ilike("username", username).maybeSingle();
      if (!data) throw notFound();
      return data;
    },
  });

  const { data: tracks } = useQuery({
    enabled: !!profile?.id,
    queryKey: ["profile-tracks", profile?.id],
    queryFn: async () => {
      const { data } = await supabase.from("tracks").select("id,title,cover_url,plays_count,likes_count,duration_seconds")
        .eq("user_id", profile!.id).eq("is_public", true).order("created_at", { ascending: false });
      return (data ?? []).map((t: any) => ({ ...t, user: { username: profile!.username, display_name: profile!.display_name, avatar_url: profile!.avatar_url } })) as TrackCardData[];
    },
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

  if (isLoading) return <AppShell><div className="p-8 text-muted-foreground">Loading...</div></AppShell>;
  if (!profile) return <AppShell><div className="p-8">Not found</div></AppShell>;

  const isSelf = viewerId === profile.id;

  return (
    <AppShell>
      <div className="relative">
        <div className="h-48 md:h-64 bg-surface-elevated overflow-hidden">
          {profile.cover_url && <img src={profile.cover_url} className="w-full h-full object-cover" alt="" />}
        </div>
        <div className="px-4 lg:px-8 max-w-5xl mx-auto -mt-16 relative">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-6">
            <div className="ring-4 ring-background rounded-full">
              <Avatar url={profile.avatar_url} fallback={profile.display_name ?? profile.username ?? "?"} size="xl" />
            </div>
            <div className="flex-1 min-w-0 sm:pb-3">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-display font-bold truncate">{profile.display_name ?? profile.username ?? ""}</h1>
                {profile.verified && <BadgeCheck className="h-6 w-6 text-primary shrink-0" />}
              </div>
              <p className="text-sm text-muted-foreground">@{profile.username}</p>
            </div>
            <div className="flex gap-2 sm:pb-3">
              {!isSelf && viewerId && (
                <button onClick={toggleFollow} className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${isFollowing ? "bg-surface border border-border" : "bg-primary text-primary-foreground"}`}>
                  {isFollowing ? "Following" : "Follow"}
                </button>
              )}
              <button onClick={share} className="px-4 py-2 rounded-full border border-border text-sm font-semibold flex items-center gap-2"><Share2 className="h-4 w-4" /></button>
            </div>
          </div>

          {profile.bio && <p className="mt-6 text-sm text-foreground/90 max-w-2xl">{profile.bio}</p>}

          <div className="mt-6 flex flex-wrap gap-6 text-sm">
            <Stat label="Followers" value={profile.followers_count} />
            <Stat label="Following" value={profile.following_count} />
            <Stat label="Plays" value={profile.total_plays} />
            <Stat label="Likes" value={profile.total_likes} />
          </div>

          {profile.genres && profile.genres.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {(profile.genres ?? []).map((g: string) => <span key={g} className="px-3 py-1 rounded-full bg-surface text-xs text-muted-foreground">{g}</span>)}
            </div>
          )}

          <section className="mt-12">
            <h2 className="text-lg font-display font-bold mb-4">Released music</h2>
            {tracks && tracks.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {tracks.map((t) => <TrackCard key={t.id} track={t} />)}
              </div>
            ) : (
              <div className="card-surface p-12 text-center text-muted-foreground">No tracks yet.</div>
            )}
          </section>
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
