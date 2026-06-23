import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppShell, Avatar } from "@/components/layout/AppShell";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useAudioPlayer, type AudioTrack } from "@/components/AudioPlayerContext";
import { Play, Pause, Swords, Trophy, Loader2, ArrowRight, Share2, Square, Users as UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from "react";

export const Route = createFileRoute("/battle/$id")({
  head: () => ({ meta: [{ title: "Battle — Soniq" }] }),
  component: BattleDetailPage,
});

function BattleDetailPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { play, pause, isPlaying, currentTrack } = useAudioPlayer();
  const navigate = useNavigate();

  const [acceptOpen, setAcceptOpen] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<any>(null);

  // Fetch battle details
  const { data: battle, isLoading } = useQuery({
    queryKey: ["battle", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("battles")
        .select(`
          *,
          challenger:profiles!battles_challenger_id_fkey(username,display_name,avatar_url,verified),
          opponent:profiles!battles_opponent_id_fkey(username,display_name,avatar_url,verified),
          challenger_track:tracks!battles_challenger_track_id_fkey(id,title,cover_url,audio_url,duration_seconds),
          opponent_track:tracks!battles_opponent_track_id_fkey(id,title,cover_url,audio_url,duration_seconds)
        `)
        .eq("id", id)
        .maybeSingle();
      if (error || !data) throw new Error("Battle not found");
      return data;
    }
  });

  // Fetch user vote
  const { data: myVote } = useQuery({
    queryKey: ["battle-vote", id, user?.id],
    enabled: !!user?.id && (battle?.status === "live" || battle?.status === "ended"),
    queryFn: async () => {
      const { data } = await supabase.from("battle_votes")
        .select("voted_for")
        .eq("battle_id", id)
        .eq("user_id", user!.id)
        .maybeSingle();
      return data?.voted_for ?? null;
    }
  });

  // Fetch top voters if ended
  const { data: topVoters } = useQuery({
    queryKey: ["battle-top-voters", id],
    enabled: battle?.status === "ended",
    queryFn: async () => {
      const { data } = await supabase.from("battle_votes")
        .select(`
          user_id,
          profiles!battle_votes_user_id_fkey(username, display_name, avatar_url)
        `)
        .eq("battle_id", id)
        .order("created_at", { ascending: true })
        .limit(10);
      return data ?? [];
    }
  });

  // Fetch opponent's tracks for accepting
  const { data: myTracks } = useQuery({
    queryKey: ["my-tracks", user?.id],
    enabled: !!user?.id && battle?.status === "pending" && battle?.opponent_id === user?.id,
    queryFn: async () => {
      const { data } = await supabase.from("tracks").select("id,title,cover_url").eq("user_id", user!.id).eq("is_public", true);
      return data ?? [];
    }
  });

  // Realtime subscription for vote counts
  useEffect(() => {
    if (!id) return;
    const channel = supabase.channel(`battle-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "battles", filter: `id=eq.${id}` },
        (payload) => {
          // Invalidate battle query to trigger a re-fetch of the latest data
          queryClient.invalidateQueries({ queryKey: ["battle", id] });
        }
      )
      .subscribe();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  const voteMutation = useMutation({
    mutationFn: async (votedFor: "challenger" | "opponent") => {
      if (!user) throw new Error("Sign in required");
      
      const votedForId = votedFor === "challenger" ? battle?.challenger_id : battle?.opponent_id;
      if (!votedForId) throw new Error("Invalid vote target");

      const { error } = await supabase.from("battle_votes").insert({
        battle_id: id,
        user_id: user.id,
        voted_for: votedForId
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Vote cast!");
      queryClient.invalidateQueries({ queryKey: ["battle-vote", id, user?.id] });
      queryClient.invalidateQueries({ queryKey: ["battle", id] }); // to get new vote counts
    },
    onError: (err: any) => toast.error(err.message || "Failed to vote")
  });

  const acceptMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTrack) throw new Error("Select a track first");
      const { error } = await supabase.from("battles").update({
        status: "live",
        opponent_track_id: selectedTrack.id,
        // Using a Postgres function or trigger for starts_at/ends_at would be better,
        // but we'll set it here. Starts now, ends in 24h.
        starts_at: new Date().toISOString(),
        ends_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Battle accepted! It's live now.");
      queryClient.invalidateQueries({ queryKey: ["battle", id] });
    }
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      await supabase.from("battles").delete().eq("id", id);
    },
    onSuccess: () => {
      toast.success("Challenge rejected");
      navigate({ to: "/battles" });
    }
  });

  const endMutation = useMutation({
    mutationFn: async () => {
      if (!user || (user.id !== battle?.challenger_id && user.id !== battle?.opponent_id)) throw new Error("Unauthorized");
      
      let winner_id = null;
      if (battle.votes_challenger > battle.votes_opponent) {
        winner_id = battle.challenger_id;
      } else if (battle.votes_opponent > battle.votes_challenger) {
        winner_id = battle.opponent_id;
      }

      const { error } = await supabase.from("battles").update({ 
        status: 'ended',
        winner_id: winner_id
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Battle ended successfully");
      queryClient.invalidateQueries({ queryKey: ["battle", id] });
      queryClient.invalidateQueries({ queryKey: ["battle-top-voters", id] });
    }
  });

  if (isLoading) return <AppShell><div className="p-12 text-center text-muted-foreground">Loading battle...</div></AppShell>;
  if (!battle) return <AppShell><div className="p-12 text-center">Battle not found</div></AppShell>;

  const totalVotes = battle.votes_challenger + battle.votes_opponent;
  const challengerPct = totalVotes > 0 ? Math.round((battle.votes_challenger / totalVotes) * 100) : 50;
  const opponentPct = 100 - challengerPct;

  const isOpponent = user?.id === battle.opponent_id;
  const isViewerChallenger = user?.id === battle.challenger_id;
  const isPending = battle.status === "pending";
  
  function handlePlay(side: "challenger" | "opponent") {
    const track = side === "challenger" ? battle.challenger_track : battle.opponent_track;
    const profile = side === "challenger" ? battle.challenger : battle.opponent;
    if (!track?.audio_url) return;

    if (currentTrack?.id === track.id && isPlaying) {
      pause();
    } else {
      const at: AudioTrack = {
        id: track.id, title: track.title, artist: profile.display_name ?? profile.username,
        artistUsername: profile.username, cover_url: track.cover_url, audio_url: track.audio_url,
        duration_seconds: track.duration_seconds
      };
      play(at);
    }
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="text-center mb-16">
          {battle.status === "live" && <span className="inline-block px-3 py-1 mb-4 rounded-full text-xs font-bold uppercase tracking-wider bg-primary/20 text-primary">Live Now</span>}
          {battle.status === "ended" && <span className="inline-block px-3 py-1 mb-4 rounded-full text-xs font-bold uppercase tracking-wider bg-surface-elevated text-foreground">Battle Ended</span>}
          {battle.status === "pending" && <span className="inline-block px-3 py-1 mb-4 rounded-full text-xs font-bold uppercase tracking-wider border border-border text-muted-foreground">Pending Challenge</span>}
          
          <div className="flex items-center justify-center gap-4">
            <h1 className="text-4xl md:text-5xl font-display font-bold px-4">{battle.title}</h1>
            <div className="flex gap-2">
              <button 
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  toast.success("Battle link copied to clipboard!");
                }}
                className="p-3 rounded-full border border-border text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition-colors"
                title="Share Battle"
              >
                <Share2 className="h-5 w-5" />
              </button>
              {(isViewerChallenger || isOpponent) && battle.status !== "ended" && battle.status !== "cancelled" && (
                <button
                  onClick={() => {
                    if (window.confirm("Are you sure you want to end this battle? Results will be finalized.")) {
                      endMutation.mutate();
                    }
                  }}
                  disabled={endMutation.isPending}
                  className="p-3 rounded-full border border-border text-red-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  title="End Battle"
                >
                  {endMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Square className="h-5 w-5 fill-current" />}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Pending Actions for Opponent */}
        {isPending && isViewerChallenger && (
          <div className="card-surface p-6 text-center mt-6 max-w-sm mx-auto">
            <h3 className="font-bold mb-2">Awaiting Opponent</h3>
            <p className="text-sm text-muted-foreground mb-4">Waiting for {battle.opponent.display_name} to accept this challenge.</p>
            <button
              onClick={() => endMutation.mutate()}
              disabled={endMutation.isPending}
              className="w-full py-2.5 rounded-full border border-red-500/50 text-red-500 hover:bg-red-500/10 font-bold text-sm transition-colors"
            >
              {endMutation.isPending ? "Ending..." : "End Challenge"}
            </button>
          </div>
        )}

        {battle.status === "pending" && isOpponent && (
          <div className="mb-16 card-surface p-6 md:p-8 text-center max-w-2xl mx-auto border-primary/30 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-primary" />
            <h2 className="text-2xl font-bold mb-2">You've been challenged!</h2>
            <p className="text-muted-foreground mb-8">@{battle.challenger.username} challenged you to a battle. Choose a track to respond.</p>
            
            {!acceptOpen ? (
              <div className="flex justify-center gap-4">
                <button onClick={() => rejectMutation.mutate()} className="px-6 py-2.5 rounded-full font-semibold border border-border hover:bg-surface-elevated transition-colors">Decline</button>
                <button onClick={() => setAcceptOpen(true)} className="px-6 py-2.5 rounded-full font-semibold bg-primary text-primary-foreground hover:opacity-90 transition-opacity">Select Track & Accept</button>
              </div>
            ) : (
              <div className="text-left space-y-4">
                <label className="block text-sm font-medium">Your tracks:</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                  {myTracks?.map(t => (
                    <button 
                      key={t.id} onClick={() => setSelectedTrack(t)}
                      className={`flex items-center gap-3 p-2 rounded-xl transition-colors border ${selectedTrack?.id === t.id ? 'border-primary bg-primary/10' : 'border-transparent bg-surface-elevated hover:border-border'}`}
                    >
                      <div className="h-10 w-10 bg-background rounded overflow-hidden shrink-0">
                        {t.cover_url && <img src={t.cover_url} className="w-full h-full object-cover" alt="" />}
                      </div>
                      <span className="text-sm font-medium truncate">{t.title}</span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-3 pt-4">
                  <button onClick={() => setAcceptOpen(false)} className="flex-1 px-4 py-2 rounded-full font-semibold border border-border">Cancel</button>
                  <button 
                    onClick={() => acceptMutation.mutate()} disabled={!selectedTrack || acceptMutation.isPending}
                    className="flex-1 px-4 py-2 rounded-full font-semibold bg-primary text-primary-foreground disabled:opacity-50 flex justify-center items-center gap-2"
                  >
                    {acceptMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    Start Battle
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Voting UI */}
        {(battle.status === "live" || battle.status === "ended") && (
          <div className="max-w-3xl mx-auto mb-16">
            <div className="flex justify-between items-end mb-2 px-2">
              <span className="font-bold text-2xl">{challengerPct}%</span>
              <span className="text-xs uppercase tracking-widest text-muted-foreground font-bold">{totalVotes} Total Votes</span>
              <span className="font-bold text-2xl">{opponentPct}%</span>
            </div>
            <div className="h-4 w-full bg-surface-elevated rounded-full overflow-hidden flex shadow-inner">
              <div className="h-full bg-primary transition-all duration-1000 ease-out" style={{ width: `${challengerPct}%` }} />
              <div className="h-full bg-accent transition-all duration-1000 ease-out" style={{ width: `${opponentPct}%` }} />
            </div>
            
            {battle.status === "live" && user && !myVote && !isOpponent && user.id !== battle.challenger_id && (
              <p className="text-center mt-4 text-sm text-muted-foreground">Listen to both tracks below and cast your vote.</p>
            )}
          </div>
        )}

        {/* Battle Arena Layout */}
        <div className="flex flex-col md:flex-row items-center md:items-stretch gap-8 md:gap-4 relative">
          
          {/* Challenger Side */}
          <div className="flex-1 w-full max-w-sm md:max-w-none card-surface p-6 rounded-3xl relative overflow-hidden group">
            {battle.winner_id === battle.challenger_id && (
              <div className="absolute top-4 right-4 bg-yellow-500/20 text-yellow-500 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 z-10">
                <Trophy className="h-3 w-3" /> Winner
              </div>
            )}
            <div className="flex flex-col items-center text-center">
              <Link to="/u/$username" params={{ username: battle.challenger.username }} className="relative mb-6 block">
                <Avatar url={battle.challenger.avatar_url} fallback={battle.challenger.display_name ?? battle.challenger.username ?? "?"} size="xl" className="ring-4 ring-background" />
              </Link>
              <h3 className="text-xl font-bold mb-1">{battle.challenger.display_name ?? battle.challenger.username}</h3>
              <p className="text-sm text-muted-foreground mb-8">Challenger</p>

              <div className="w-full aspect-square bg-surface-elevated rounded-2xl overflow-hidden relative mb-6 shadow-xl">
                {battle.challenger_track?.cover_url && <img src={battle.challenger_track.cover_url} className="w-full h-full object-cover" alt="" />}
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handlePlay("challenger")} className="h-16 w-16 rounded-full bg-primary text-primary-foreground grid place-items-center shadow-lift hover:scale-105 transition-transform">
                    {currentTrack?.id === battle.challenger_track?.id && isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-1" />}
                  </button>
                </div>
              </div>
              <p className="font-semibold text-lg">{battle.challenger_track?.title}</p>

              {battle.status === "live" && !isOpponent && user?.id !== battle.challenger_id && (
                <button 
                  onClick={() => {
                    if (!user) {
                      navigate({ to: "/auth" });
                      return;
                    }
                    voteMutation.mutate("challenger");
                  }}
                  disabled={!!myVote || voteMutation.isPending}
                  className={`mt-8 w-full py-4 rounded-xl font-bold text-lg transition-all ${myVote === "challenger" ? "bg-primary text-primary-foreground ring-4 ring-primary/30" : myVote ? "opacity-50 bg-surface-elevated" : "bg-primary text-primary-foreground hover:brightness-110 shadow-lift"}`}
                >
                  {myVote === "challenger" ? "Voted" : "Vote"}
                </button>
              )}
            </div>
          </div>

          {/* VS Center */}
          <div className="shrink-0 flex items-center justify-center z-10 -my-4 md:my-0">
            <div className="h-16 w-16 rounded-full bg-background border-4 border-surface shadow-2xl grid place-items-center relative">
              <Swords className="h-6 w-6 text-muted-foreground" />
            </div>
          </div>

          {/* Opponent Side */}
          <div className="flex-1 w-full max-w-sm md:max-w-none card-surface p-6 rounded-3xl relative overflow-hidden group">
            {battle.winner_id === battle.opponent_id && (
              <div className="absolute top-4 right-4 bg-yellow-500/20 text-yellow-500 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 z-10">
                <Trophy className="h-3 w-3" /> Winner
              </div>
            )}
            <div className="flex flex-col items-center text-center">
              <Link to="/u/$username" params={{ username: battle.opponent.username }} className="relative mb-6 block">
                <Avatar url={battle.opponent.avatar_url} fallback={battle.opponent.display_name ?? battle.opponent.username ?? "?"} size="xl" className="ring-4 ring-background" />
              </Link>
              <h3 className="text-xl font-bold mb-1">{battle.opponent.display_name ?? battle.opponent.username}</h3>
              <p className="text-sm text-muted-foreground mb-8">Opponent</p>

              <div className="w-full aspect-square bg-surface-elevated rounded-2xl overflow-hidden relative mb-6 shadow-xl flex items-center justify-center">
                {battle.opponent_track?.cover_url ? (
                  <>
                    <img src={battle.opponent_track.cover_url} className="w-full h-full object-cover" alt="" />
                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => handlePlay("opponent")} className="h-16 w-16 rounded-full bg-primary text-primary-foreground grid place-items-center shadow-lift hover:scale-105 transition-transform">
                        {currentTrack?.id === battle.opponent_track?.id && isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-1" />}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="text-center p-6">
                    <p className="text-muted-foreground font-medium">Waiting for track</p>
                  </div>
                )}
              </div>
              <p className="font-semibold text-lg">{battle.opponent_track?.title ?? "—"}</p>

              {battle.status === "live" && !isOpponent && user?.id !== battle.challenger_id && (
                <button 
                  onClick={() => {
                    if (!user) {
                      navigate({ to: "/auth" });
                      return;
                    }
                    voteMutation.mutate("opponent");
                  }}
                  disabled={!!myVote || voteMutation.isPending}
                  className={`mt-8 w-full py-4 rounded-xl font-bold text-lg transition-all ${myVote === "opponent" ? "bg-accent text-foreground ring-4 ring-accent/30" : myVote ? "opacity-50 bg-surface-elevated" : "bg-accent text-foreground hover:brightness-110 shadow-lift"}`}
                >
                  {myVote === "opponent" ? "Voted" : "Vote"}
                </button>
              )}
            </div>
          </div>

        </div>

        {/* Results & Stats */}
        {battle.status === "ended" && topVoters && topVoters.length > 0 && (
          <div className="mt-16 max-w-4xl mx-auto card-surface p-6 md:p-8 rounded-3xl text-center">
            <h2 className="text-2xl font-bold mb-8 flex items-center justify-center gap-2">
              <UsersIcon className="h-6 w-6 text-primary" /> Top Voters
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {topVoters.map((voter: any) => (
                <Link key={voter.user_id} to="/u/$username" params={{ username: voter.profiles.username }} className="flex flex-col items-center p-4 rounded-xl bg-surface hover:bg-surface-elevated transition-colors border border-border group">
                  <Avatar url={voter.profiles.avatar_url} fallback={voter.profiles.display_name ?? voter.profiles.username} size="md" className="mb-3 group-hover:scale-110 transition-transform" />
                  <p className="text-sm font-semibold truncate w-full text-center">{voter.profiles.display_name ?? voter.profiles.username}</p>
                  <p className="text-xs text-muted-foreground truncate w-full text-center">@{voter.profiles.username}</p>
                </Link>
              ))}
            </div>
            {topVoters.length === 10 && (
              <p className="text-sm text-muted-foreground mt-6">Showing the first 10 voters.</p>
            )}
          </div>
        )}

      </div>
    </AppShell>
  );
}
