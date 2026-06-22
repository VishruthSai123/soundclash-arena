import { Play, Heart, MoreHorizontal, BadgeCheck, Trash2 } from "lucide-react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useAudioPlayer } from "./AudioPlayerContext";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth, useProfile } from "@/lib/auth";

export interface TrackCardData {
  id: string;
  title: string;
  cover_url: string | null;
  audio_url?: string;
  plays_count: number;
  likes_count: number;
  duration_seconds: number | null;
  user: { username: string | null; display_name: string | null; avatar_url: string | null; verified?: boolean };
}

export function TrackCard({ track, contextTracks }: { track: TrackCardData, contextTracks?: TrackCardData[] }) {
  const player = useAudioPlayer();
  const navigate = useNavigate();
  const [localPlays, setLocalPlays] = useState(track.plays_count);
  const { user } = useAuth();
  const { profile } = useProfile(user?.id);
  const isOwner = profile?.username === track.user.username;

  const router = useRouter();

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this track?")) return;
    await supabase.from("tracks").delete().eq("id", track.id);
    router.invalidate();
  }

  function handlePlay(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (track.audio_url) {
      // Increment plays
      setLocalPlays(p => p + 1);
      supabase.auth.getUser().then(({ data }) => {
        supabase.from("play_history").insert({ track_id: track.id, user_id: data.user?.id ?? null }).then();
      });

      player.play({
        id: track.id,
        title: track.title,
        artist: track.user.display_name ?? track.user.username ?? "Unknown",
        artistUsername: track.user.username,
        cover_url: track.cover_url,
        audio_url: track.audio_url,
        duration_seconds: track.duration_seconds
      });

      if (contextTracks) {
        player.clearQueue();
        const currentIndex = contextTracks.findIndex(t => t.id === track.id);
        if (currentIndex !== -1) {
          for (let i = currentIndex + 1; i < contextTracks.length; i++) {
            const nextT = contextTracks[i];
            if (nextT.audio_url) {
              player.addToQueue({
                id: nextT.id,
                title: nextT.title,
                artist: nextT.user.display_name ?? nextT.user.username ?? "Unknown",
                artistUsername: nextT.user.username,
                cover_url: nextT.cover_url,
                audio_url: nextT.audio_url,
                duration_seconds: nextT.duration_seconds
              });
            }
          }
        }
      }
    } else {
      // If audio_url is missing, just go to track page where it will be fetched
      navigate({ to: "/track/$id", params: { id: track.id } });
    }
  }

  return (
    <Link to="/track/$id" params={{ id: track.id }} className="p-4 rounded-md bg-transparent hover:bg-surface transition-colors group cursor-pointer block">
      <div className="relative aspect-square rounded-lg overflow-hidden bg-surface-elevated">
        {track.cover_url ? (
          <img src={track.cover_url} alt={track.title} loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-surface to-surface-elevated" />
        )}
        <button 
          onClick={handlePlay}
          className="absolute bottom-2 right-2 h-10 w-10 rounded-full bg-primary text-primary-foreground grid place-items-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all shadow-lift"
        >
          <Play className="h-4 w-4 fill-current ml-0.5" />
        </button>
      </div>
      <div className="mt-3 px-1">
        <p className="font-semibold text-sm truncate">{track.title}</p>
        {track.user.username && (
          <div 
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate({ to: "/u/$username", params: { username: track.user.username! }}); }} 
            className="text-xs text-muted-foreground hover:text-foreground truncate flex items-center gap-1 mt-0.5"
          >
            <span className="truncate">{track.user.display_name ?? track.user.username}</span>
            {track.user.verified && <BadgeCheck className="h-3.5 w-3.5 text-background fill-primary shrink-0" />}
          </div>
        )}
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground relative z-10">
          <div className="flex gap-3">
            <span>{formatPlays(localPlays)} plays</span>
            <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {track.likes_count}</span>
          </div>
          {isOwner && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); }} className="p-1 -mr-1 rounded-full hover:bg-surface-elevated text-muted-foreground hover:text-foreground transition-colors">
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                <DropdownMenuItem onClick={handleDelete} className="text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer">
                  <Trash2 className="h-4 w-4 mr-2" /> Delete Track
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </Link>
  );
}

export function TrackRow({ track, index, contextTracks }: { track: TrackCardData; index?: number, contextTracks?: TrackCardData[] }) {
  const player = useAudioPlayer();
  const navigate = useNavigate();
  const [localPlays, setLocalPlays] = useState(track.plays_count);
  const { user } = useAuth();
  const { profile } = useProfile(user?.id);
  const isOwner = profile?.username === track.user.username;

  const router = useRouter();

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this track?")) return;
    await supabase.from("tracks").delete().eq("id", track.id);
    router.invalidate();
  }

  function handlePlay(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (track.audio_url) {
      // Increment plays
      setLocalPlays(p => p + 1);
      supabase.auth.getUser().then(({ data }) => {
        supabase.from("play_history").insert({ track_id: track.id, user_id: data.user?.id ?? null }).then();
      });

      player.play({
        id: track.id,
        title: track.title,
        artist: track.user.display_name ?? track.user.username ?? "Unknown",
        artistUsername: track.user.username,
        cover_url: track.cover_url,
        audio_url: track.audio_url,
        duration_seconds: track.duration_seconds
      });

      if (contextTracks) {
        player.clearQueue();
        const currentIndex = contextTracks.findIndex(t => t.id === track.id);
        if (currentIndex !== -1) {
          for (let i = currentIndex + 1; i < contextTracks.length; i++) {
            const nextT = contextTracks[i];
            if (nextT.audio_url) {
              player.addToQueue({
                id: nextT.id,
                title: nextT.title,
                artist: nextT.user.display_name ?? nextT.user.username ?? "Unknown",
                artistUsername: nextT.user.username,
                cover_url: nextT.cover_url,
                audio_url: nextT.audio_url,
                duration_seconds: nextT.duration_seconds
              });
            }
          }
        }
      }
    } else {
      navigate({ to: "/track/$id", params: { id: track.id } });
    }
  }

  return (
    <Link to="/track/$id" params={{ id: track.id }} className="flex items-center gap-4 p-2 rounded-lg hover:bg-accent/50 group block">
      {index != null && <span className="w-6 text-center text-sm text-muted-foreground">{index + 1}</span>}
      <div className="relative h-12 w-12 rounded-md overflow-hidden bg-surface-elevated shrink-0">
        {track.cover_url ? <img src={track.cover_url} className="w-full h-full object-cover" alt="" /> : null}
        <button 
          onClick={handlePlay}
          className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <Play className="h-4 w-4 fill-white" />
        </button>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{track.title}</p>
        <div 
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate({ to: "/u/$username", params: { username: track.user.username! }}); }}
          className="text-xs text-muted-foreground hover:text-foreground truncate cursor-pointer w-fit flex items-center gap-1 mt-0.5"
        >
          <span className="truncate">{track.user.display_name ?? track.user.username}</span>
          {track.user.verified && <BadgeCheck className="h-3 w-3 text-background fill-primary shrink-0" />}
        </div>
      </div>
      <span className="text-xs text-muted-foreground hidden sm:block">{formatPlays(localPlays)} plays</span>
      <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(track.duration_seconds)}</span>
      
      {isOwner ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); }} className="p-2 relative z-10 text-muted-foreground hover:text-foreground">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
            <DropdownMenuItem onClick={handleDelete} className="text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer">
              <Trash2 className="h-4 w-4 mr-2" /> Delete Track
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="w-8" />
      )}
    </Link>
  );
}

export function formatPlays(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(n);
}

export function formatDuration(s: number | null): string {
  if (!s) return "—";
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}
