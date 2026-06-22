import { Play, Heart, MoreHorizontal } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useAudioPlayer } from "./AudioPlayerContext";

export interface TrackCardData {
  id: string;
  title: string;
  cover_url: string | null;
  audio_url?: string;
  plays_count: number;
  likes_count: number;
  duration_seconds: number | null;
  user: { username: string | null; display_name: string | null; avatar_url: string | null };
}

export function TrackCard({ track }: { track: TrackCardData }) {
  const player = useAudioPlayer();
  const navigate = useNavigate();

  function handlePlay(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (track.audio_url) {
      player.play({
        id: track.id,
        title: track.title,
        artist: track.user.display_name ?? track.user.username ?? "Unknown",
        artistUsername: track.user.username,
        cover_url: track.cover_url,
        audio_url: track.audio_url,
        duration_seconds: track.duration_seconds
      });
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
            className="text-xs text-muted-foreground hover:text-foreground truncate block"
          >
            {track.user.display_name ?? track.user.username}
          </div>
        )}
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>{formatPlays(track.plays_count)} plays</span>
          <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {track.likes_count}</span>
        </div>
      </div>
    </Link>
  );
}

export function TrackRow({ track, index }: { track: TrackCardData; index?: number }) {
  const player = useAudioPlayer();
  const navigate = useNavigate();

  function handlePlay(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (track.audio_url) {
      player.play({
        id: track.id,
        title: track.title,
        artist: track.user.display_name ?? track.user.username ?? "Unknown",
        artistUsername: track.user.username,
        cover_url: track.cover_url,
        audio_url: track.audio_url,
        duration_seconds: track.duration_seconds
      });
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
        <p 
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate({ to: "/u/$username", params: { username: track.user.username! }}); }}
          className="text-xs text-muted-foreground hover:text-foreground truncate cursor-pointer w-fit"
        >
          {track.user.display_name ?? track.user.username}
        </p>
      </div>
      <span className="text-xs text-muted-foreground hidden sm:block">{formatPlays(track.plays_count)} plays</span>
      <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(track.duration_seconds)}</span>
      <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); }} className="p-2 text-muted-foreground hover:text-foreground"><MoreHorizontal className="h-4 w-4" /></button>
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
