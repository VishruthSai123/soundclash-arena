import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Avatar } from "@/components/layout/AppShell";
import { TrackCard, TrackRow, type TrackCardData, formatPlays, formatDuration } from "@/components/TrackCard";
import { useAudioPlayer, type AudioTrack } from "@/components/AudioPlayerContext";
import { Play, Pause, Heart, Repeat2, Share2, MessageSquare, Trash2, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/track/$id")({
  component: TrackPage,
});

function TrackPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [tab, setTab] = useState<"lyrics" | "comments" | "related">("comments");
  const [commentText, setCommentText] = useState("");

  const { play, pause, isPlaying, currentTrack } = useAudioPlayer();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  // Fetch track
  const { data: track, isLoading } = useQuery({
    queryKey: ["track", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tracks")
        .select("*, profiles!tracks_user_id_fkey(username,display_name,avatar_url,verified)")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) throw new Error("Track not found");
      return data;
    },
  });

  // Fetch user interactions (liked, reposted)
  const { data: interactions } = useQuery({
    queryKey: ["track-interactions", id, userId],
    enabled: !!userId,
    queryFn: async () => {
      const [{ data: liked }, { data: reposted }] = await Promise.all([
        supabase.from("likes").select("track_id").eq("track_id", id).eq("user_id", userId!).maybeSingle(),
        supabase.from("reposts").select("track_id").eq("track_id", id).eq("user_id", userId!).maybeSingle(),
      ]);
      return { liked: !!liked, reposted: !!reposted };
    },
  });

  // Fetch comments
  const { data: comments, isLoading: commentsLoading } = useQuery({
    queryKey: ["track-comments", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("comments")
        .select("*, profiles!comments_user_id_fkey(username,display_name,avatar_url,verified)")
        .eq("track_id", id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  // Realtime subscription for comments
  useEffect(() => {
    if (!id) return;
    const channel = supabase.channel(`track-${id}-comments`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "comments", filter: `track_id=eq.${id}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ["track-comments", id] });
        }
      )
      .subscribe();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  // Fetch related
  const { data: related } = useQuery({
    queryKey: ["track-related", track?.genre],
    enabled: !!track?.genre,
    queryFn: async () => {
      const { data } = await supabase
        .from("tracks")
        .select("id,title,cover_url,plays_count,likes_count,duration_seconds,profiles!tracks_user_id_fkey(username,display_name,avatar_url,verified)")
        .eq("genre", track!.genre)
        .neq("id", id)
        .eq("is_public", true)
        .limit(6);
      return (data ?? []).map((t: any) => ({
        id: t.id, title: t.title, cover_url: t.cover_url, plays_count: t.plays_count,
        likes_count: t.likes_count, duration_seconds: t.duration_seconds,
        user: { username: t.profiles?.username, display_name: t.profiles?.display_name, avatar_url: t.profiles?.avatar_url },
      })) as TrackCardData[];
    },
  });

  // Mutations
  const toggleLike = useMutation({
    mutationFn: async () => {
      if (!userId) { navigate({ to: "/auth" }); throw new Error("Sign in required"); }
      if (interactions?.liked) {
        await supabase.from("likes").delete().eq("track_id", id).eq("user_id", userId);
      } else {
        await supabase.from("likes").insert({ track_id: id, user_id: userId });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["track-interactions", id, userId] });
      queryClient.invalidateQueries({ queryKey: ["track", id] });
    },
  });

  const toggleRepost = useMutation({
    mutationFn: async () => {
      if (!userId) { navigate({ to: "/auth" }); throw new Error("Sign in required"); }
      if (interactions?.reposted) {
        await supabase.from("reposts").delete().eq("track_id", id).eq("user_id", userId);
      } else {
        await supabase.from("reposts").insert({ track_id: id, user_id: userId });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["track-interactions", id, userId] });
    },
  });

  const postComment = useMutation({
    mutationFn: async (content: string) => {
      if (!userId) throw new Error("Sign in required");
      await supabase.from("comments").insert({ track_id: id, user_id: userId, content });
    },
    onSuccess: () => {
      setCommentText("");
      queryClient.invalidateQueries({ queryKey: ["track-comments", id] });
    },
  });

  const deleteComment = useMutation({
    mutationFn: async (commentId: string) => {
      await supabase.from("comments").delete().eq("id", commentId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["track-comments", id] }),
  });

  if (isLoading) return <AppShell><div className="p-12 text-center text-muted-foreground">Loading track...</div></AppShell>;
  if (!track) return <AppShell><div className="p-12 text-center">Track not found</div></AppShell>;

  const isCurrent = currentTrack?.id === track.id;
  const isPlayingCurrent = isCurrent && isPlaying;

  function handlePlay() {
    if (isPlayingCurrent) {
      pause();
    } else {
      const at: AudioTrack = {
        id: track.id,
        title: track.title,
        artist: track.profiles.display_name ?? track.profiles.username,
        artistUsername: track.profiles.username,
        cover_url: track.cover_url,
        audio_url: track.audio_url,
        duration_seconds: track.duration_seconds
      };
      play(at);
      // Increment play count (fire and forget)
      supabase.from("play_history").insert({ track_id: track.id, user_id: userId }).then();
      // Supabase RPC or trigger handles the plays_count increment on the track
    }
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 lg:px-8 py-6">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row gap-8 items-start mb-12">
          {/* Cover */}
          <div className="w-full md:w-80 shrink-0 aspect-square rounded-2xl overflow-hidden bg-surface-elevated shadow-lift relative group">
            {track.cover_url ? (
              <img src={track.cover_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-surface to-surface-elevated" />
            )}
            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <button onClick={handlePlay} className="h-20 w-20 rounded-full bg-primary text-primary-foreground grid place-items-center shadow-lift hover:scale-105 transition-transform">
                {isPlayingCurrent ? <Pause className="h-8 w-8" /> : <Play className="h-8 w-8 ml-1" />}
              </button>
            </div>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-2">
            <div>
              <div className="flex items-center gap-3 mb-3">
                {track.genre && <span className="px-3 py-1 rounded-full bg-surface text-xs font-medium text-muted-foreground">{track.genre}</span>}
                <span className="text-xs text-muted-foreground">{new Date(track.created_at).toLocaleDateString()}</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-display font-bold leading-tight mb-2 truncate">{track.title}</h1>
              <Link to="/u/$username" params={{ username: track.profiles.username }} className="flex items-center gap-3 w-fit group">
                <Avatar url={track.profiles.avatar_url} fallback={track.profiles.display_name ?? track.profiles.username} size="sm" />
                <span className="text-lg text-muted-foreground group-hover:text-foreground transition-colors">{track.profiles.display_name ?? track.profiles.username}</span>
              </Link>
            </div>

            <div className="mt-8">
              <div className="flex items-center gap-6 mb-6 text-sm">
                <div className="flex items-center gap-2"><Play className="h-4 w-4 text-muted-foreground" /> <span className="font-semibold">{formatPlays(track.plays_count)}</span> <span className="text-muted-foreground">plays</span></div>
                <div className="flex items-center gap-2"><Heart className="h-4 w-4 text-muted-foreground" /> <span className="font-semibold">{track.likes_count}</span> <span className="text-muted-foreground">likes</span></div>
                <div className="flex items-center gap-2 text-muted-foreground tabular-nums">{formatDuration(track.duration_seconds)}</div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button onClick={handlePlay} className="h-12 px-8 rounded-full bg-primary text-primary-foreground font-semibold flex items-center gap-2 hover:opacity-90 transition-opacity">
                  {isPlayingCurrent ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                  {isPlayingCurrent ? "Pause" : "Play"}
                </button>
                <button onClick={() => toggleLike.mutate()} className={`h-12 w-12 rounded-full border grid place-items-center transition-colors ${interactions?.liked ? "bg-primary/20 border-primary text-primary" : "border-border bg-surface hover:bg-surface-elevated text-muted-foreground hover:text-foreground"}`}>
                  <Heart className={`h-5 w-5 ${interactions?.liked ? "fill-current" : ""}`} />
                </button>
                <button onClick={() => toggleRepost.mutate()} className={`h-12 w-12 rounded-full border grid place-items-center transition-colors ${interactions?.reposted ? "bg-primary/20 border-primary text-primary" : "border-border bg-surface hover:bg-surface-elevated text-muted-foreground hover:text-foreground"}`}>
                  <Repeat2 className="h-5 w-5" />
                </button>
                <button onClick={() => { navigator.clipboard.writeText(window.location.href); toast.success("Link copied"); }} className="h-12 w-12 rounded-full border border-border bg-surface hover:bg-surface-elevated text-muted-foreground hover:text-foreground grid place-items-center transition-colors">
                  <Share2 className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Description (if any) */}
        {track.description && (
          <div className="mb-10 text-sm text-foreground/90 max-w-3xl whitespace-pre-wrap">{track.description}</div>
        )}

        {/* Tabs */}
        <div className="flex items-center gap-6 border-b border-border mb-6">
          <TabButton active={tab === "comments"} onClick={() => setTab("comments")} icon={MessageSquare} label={`Comments (${comments?.length ?? 0})`} />
          <TabButton active={tab === "lyrics"} onClick={() => setTab("lyrics")} label="Lyrics" />
          <TabButton active={tab === "related"} onClick={() => setTab("related")} label="Related tracks" />
        </div>

        {/* Tab Content */}
        <div className="max-w-3xl">
          {tab === "lyrics" && (
            <div className="pt-6">
              {track.lyrics ? (
                <div className="whitespace-pre-wrap font-medium text-lg leading-relaxed">{track.lyrics}</div>
              ) : (
                <p className="text-muted-foreground text-center py-8">No lyrics available for this track.</p>
              )}
            </div>
          )}

          {tab === "comments" && (
            <div>
              {userId ? (
                <div className="flex gap-4 mb-8">
                  <div className="h-10 w-10 shrink-0 rounded-full bg-surface-elevated mt-1" /> {/* User avatar placeholder if we don't have it fetched */}
                  <div className="flex-1">
                    <textarea 
                      value={commentText} onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Write a comment..." rows={2}
                      className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm outline-none focus:border-primary resize-none transition-colors"
                    />
                    <div className="mt-2 flex justify-end">
                      <button 
                        disabled={!commentText.trim() || postComment.isPending} 
                        onClick={() => postComment.mutate(commentText.trim())}
                        className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50 flex items-center gap-2"
                      >
                        {postComment.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                        Post comment
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-6 text-center mb-8">
                  <p className="text-sm text-muted-foreground mb-4">Sign in to join the conversation.</p>
                  <Link to="/auth" className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">Sign in</Link>
                </div>
              )}

              <div className="space-y-6">
                {commentsLoading ? (
                  <p className="text-muted-foreground text-sm">Loading comments...</p>
                ) : comments?.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-4">No comments yet. Be the first to share your thoughts!</p>
                ) : (
                  comments?.map((c: any) => (
                    <div key={c.id} className="flex gap-4">
                      <Link to="/u/$username" params={{ username: c.profiles.username }}>
                        <Avatar url={c.profiles.avatar_url} fallback={c.profiles.display_name ?? c.profiles.username} size="md" />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start">
                          <p className="text-sm">
                            <Link to="/u/$username" params={{ username: c.profiles.username }} className="font-semibold hover:underline">
                              {c.profiles.display_name ?? c.profiles.username}
                            </Link>
                            <span className="text-xs text-muted-foreground ml-3">{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
                          </p>
                          {userId === c.user_id && (
                            <button onClick={() => deleteComment.mutate(c.id)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-foreground/90 whitespace-pre-wrap">{c.content}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "related" && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {related?.length === 0 ? (
                <p className="col-span-full text-muted-foreground text-sm py-4">No related tracks found.</p>
              ) : (
                related?.map((t) => <TrackCard key={t.id} track={t} />)
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function TabButton({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon?: any; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`pb-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
        active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {Icon && <Icon className="h-4 w-4" />}
      {label}
    </button>
  );
}
