import { Play, Heart, MoreHorizontal } from "lucide-react";
import { Link } from "@tanstack/react-router";

export interface TrackCardData {
  id: string;
  title: string;
  cover_url: string | null;
  plays_count: number;
  likes_count: number;
  duration_seconds: number | null;
  user: { username: string | null; display_name: string | null; avatar_url: string | null };
}

export function TrackCard({ track }: { track: TrackCardData }) {
  return (
    <div className="card-surface p-3 hover-lift group cursor-pointer">
      <div className="relative aspect-square rounded-lg overflow-hidden bg-surface-elevated">
        {track.cover_url ? (
          <img src={track.cover_url} alt={track.title} loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-surface to-surface-elevated" />
        )}
        <button className="absolute bottom-2 right-2 h-10 w-10 rounded-full bg-primary text-primary-foreground grid place-items-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all shadow-lift">
          <Play className="h-4 w-4 fill-current ml-0.5" />
        </button>
      </div>
      <div className="mt-3 px-1">
        <p className="font-semibold text-sm truncate">{track.title}</p>
        {track.user.username && (
          <Link to="/u/$username" params={{ username: track.user.username }} className="text-xs text-muted-foreground hover:text-foreground truncate block">
            {track.user.display_name ?? track.user.username}
          </Link>
        )}
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>{formatPlays(track.plays_count)} plays</span>
          <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {track.likes_count}</span>
        </div>
      </div>
    </div>
  );
}

export function TrackRow({ track, index }: { track: TrackCardData; index?: number }) {
  return (
    <div className="flex items-center gap-4 p-2 rounded-lg hover:bg-accent/50 group">
      {index != null && <span className="w-6 text-center text-sm text-muted-foreground">{index + 1}</span>}
      <div className="relative h-12 w-12 rounded-md overflow-hidden bg-surface-elevated shrink-0">
        {track.cover_url ? <img src={track.cover_url} className="w-full h-full object-cover" alt="" /> : null}
        <button className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
          <Play className="h-4 w-4 fill-white" />
        </button>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{track.title}</p>
        <p className="text-xs text-muted-foreground truncate">{track.user.display_name ?? track.user.username}</p>
      </div>
      <span className="text-xs text-muted-foreground hidden sm:block">{formatPlays(track.plays_count)} plays</span>
      <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(track.duration_seconds)}</span>
      <button className="p-2 text-muted-foreground hover:text-foreground"><MoreHorizontal className="h-4 w-4" /></button>
    </div>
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
