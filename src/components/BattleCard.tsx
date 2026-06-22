import { Link } from "@tanstack/react-router";
import { Avatar } from "./layout/AppShell";
import { formatDistanceToNow } from "date-fns";
import { BadgeCheck } from "lucide-react";

export interface BattleCardData {
  id: string;
  title: string;
  status: "pending" | "accepted" | "live" | "ended";
  created_at: string;
  ends_at: string | null;
  winner_id: string | null;
  challenger: { username: string | null; display_name: string | null; avatar_url: string | null; verified?: boolean };
  opponent: { username: string | null; display_name: string | null; avatar_url: string | null; verified?: boolean };
  challenger_track: { title: string; cover_url: string | null };
  opponent_track: { title: string; cover_url: string | null };
  votes_challenger: number;
  votes_opponent: number;
}

export function BattleCard({ battle }: { battle: BattleCardData }) {
  const totalVotes = battle.votes_challenger + battle.votes_opponent;
  const challengerPct = totalVotes > 0 ? Math.round((battle.votes_challenger / totalVotes) * 100) : 50;
  const opponentPct = 100 - challengerPct;

  return (
    <Link to="/battles_/$id" params={{ id: battle.id }} className="card-surface p-4 md:p-6 block hover-lift group relative overflow-hidden">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Badge status={battle.status} />
          <span className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(battle.created_at), { addSuffix: true })}</span>
        </div>
        <p className="text-sm font-semibold truncate max-w-[150px]">{battle.title}</p>
      </div>

      <div className="flex items-center justify-between gap-4">
        {/* Challenger */}
        <div className="flex-1 flex flex-col items-center text-center">
          <div className={`relative ${battle.winner_id === battle.challenger.username ? "ring-2 ring-primary rounded-full ring-offset-2 ring-offset-surface" : ""}`}>
            <Avatar url={battle.challenger.avatar_url} fallback={battle.challenger.display_name ?? battle.challenger.username ?? "?"} size="lg" />
            {battle.winner_id && battle.winner_id !== battle.challenger.username && (
              <div className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center">
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/80">Eliminated</span>
              </div>
            )}
          </div>
          <p className="mt-3 font-semibold text-sm truncate w-full flex items-center justify-center gap-1">
            <span className="truncate">{battle.challenger.display_name ?? battle.challenger.username}</span>
            {battle.challenger.verified && <BadgeCheck className="h-3.5 w-3.5 text-primary shrink-0" />}
          </p>
          <p className="text-xs text-muted-foreground truncate w-full">{battle.challenger_track?.title}</p>
        </div>

        {/* VS */}
        <div className="shrink-0 flex flex-col items-center justify-center">
          <div className="h-10 w-10 rounded-full bg-surface-elevated grid place-items-center text-xs font-bold text-muted-foreground shadow-inner">VS</div>
        </div>

        {/* Opponent */}
        <div className="flex-1 flex flex-col items-center text-center">
          <div className={`relative ${battle.winner_id === battle.opponent.username ? "ring-2 ring-primary rounded-full ring-offset-2 ring-offset-surface" : ""}`}>
            <Avatar url={battle.opponent.avatar_url} fallback={battle.opponent.display_name ?? battle.opponent.username ?? "?"} size="lg" />
            {battle.winner_id && battle.winner_id !== battle.opponent.username && (
              <div className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center">
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/80">Eliminated</span>
              </div>
            )}
          </div>
          <p className="mt-3 font-semibold text-sm truncate w-full flex items-center justify-center gap-1">
            <span className="truncate">{battle.opponent.display_name ?? battle.opponent.username}</span>
            {battle.opponent.verified && <BadgeCheck className="h-3.5 w-3.5 text-primary shrink-0" />}
          </p>
          <p className="text-xs text-muted-foreground truncate w-full">{battle.opponent_track?.title ?? "Awaiting track"}</p>
        </div>
      </div>

      {/* Votes Bar */}
      {(battle.status === "live" || battle.status === "ended") && (
        <div className="mt-8">
          <div className="flex justify-between text-xs font-bold mb-2">
            <span>{challengerPct}%</span>
            <span className="text-muted-foreground uppercase tracking-wider text-[10px]">{totalVotes} Votes</span>
            <span>{opponentPct}%</span>
          </div>
          <div className="h-2 w-full bg-surface-elevated rounded-full overflow-hidden flex">
            <div className="h-full bg-primary transition-all duration-1000 ease-out" style={{ width: `${challengerPct}%` }} />
            <div className="h-full bg-accent transition-all duration-1000 ease-out" style={{ width: `${opponentPct}%` }} />
          </div>
        </div>
      )}
    </Link>
  );
}

function Badge({ status }: { status: BattleCardData["status"] }) {
  if (status === "live") return <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary text-primary-foreground">Live</span>;
  if (status === "ended") return <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-surface-elevated text-foreground">Ended</span>;
  if (status === "pending") return <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-border text-muted-foreground">Pending</span>;
  return <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-accent text-foreground">{status}</span>;
}
