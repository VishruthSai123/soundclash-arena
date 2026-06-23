import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { useInfiniteQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BattleCard, type BattleCardData } from "@/components/BattleCard";
import { CreateBattleDialog } from "@/components/CreateBattleDialog";
import { InfiniteScroll } from "@/components/InfiniteScroll";
import { useAuth } from "@/lib/auth";
import { useState } from "react";
import { Swords } from "lucide-react";

export const Route = createFileRoute("/battles")({
  head: () => ({ meta: [{ title: "Arena Battles — Soniq" }] }),
  component: BattlesPage,
});

function BattlesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"all" | "live" | "pending" | "ended">("all");

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["battles", tab],
    queryFn: async ({ pageParam = 0 }) => {
      let query = supabase.from("battles")
        .select(`
          id, title, status, created_at, ends_at, winner_id, votes_challenger, votes_opponent,
          challenger:profiles!battles_challenger_id_fkey(username,display_name,avatar_url,verified),
          opponent:profiles!battles_opponent_id_fkey(username,display_name,avatar_url,verified),
          challenger_track:tracks!battles_challenger_track_id_fkey(title,cover_url),
          opponent_track:tracks!battles_opponent_track_id_fkey(title,cover_url)
        `)
        .order("created_at", { ascending: false });

      if (tab !== "all") {
        query = query.eq("status", tab);
      } else {
        // Exclude pending from "all" unless user is involved
        if (user) {
          query = query.or(`status.in.(live,ended),and(status.eq.pending,or(challenger_id.eq.${user.id},opponent_id.eq.${user.id}))`);
        } else {
          query = query.in("status", ["live", "ended"]);
        }
      }

      const { data, error } = await query.range(pageParam * 20, (pageParam + 1) * 20 - 1);
      if (error) throw error;
      return data as unknown as BattleCardData[];
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => lastPage.length === 20 ? allPages.length : undefined
  });

  const battles = data?.pages.flat() ?? [];

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-10">
          <div>
            <h1 className="text-4xl font-display font-bold flex items-center gap-3">
              <Swords className="h-8 w-8 text-primary" />
              The Arena
            </h1>
            <p className="mt-2 text-muted-foreground text-sm">Head-to-head music battles. Vote for the winner.</p>
          </div>
          
          {user ? (
            <CreateBattleDialog trigger={
              <button className="h-12 px-6 rounded-full bg-primary text-primary-foreground font-semibold flex items-center gap-2 hover:opacity-90 transition-opacity">
                <Swords className="h-5 w-5" />
                Challenge Artist
              </button>
            } />
          ) : (
            <button onClick={() => navigate({ to: "/auth" })} className="h-12 px-6 rounded-full bg-primary text-primary-foreground font-semibold flex items-center gap-2 hover:opacity-90 transition-opacity">
              <Swords className="h-5 w-5" />
              Challenge Artist
            </button>
          )}
        </div>

        <div className="flex items-center gap-6 border-b border-border mb-8 overflow-x-auto custom-scrollbar">
          <TabButton active={tab === "all"} onClick={() => setTab("all")} label="All Battles" />
          <TabButton active={tab === "live"} onClick={() => setTab("live")} label="Live" />
          {user && <TabButton active={tab === "pending"} onClick={() => setTab("pending")} label="Pending" />}
          <TabButton active={tab === "ended"} onClick={() => setTab("ended")} label="Completed" />
        </div>

        {isLoading ? (
          <div className="text-center py-20 text-muted-foreground">Loading battles...</div>
        ) : battles.length === 0 ? (
          <div className="text-center py-20 card-surface">
            <Swords className="h-12 w-12 mx-auto text-muted-foreground opacity-20 mb-4" />
            <p className="text-muted-foreground font-medium">No battles found in this category.</p>
          </div>
        ) : (
          <>
            <div className="grid md:grid-cols-2 gap-6">
              {battles.map((b) => <BattleCard key={b.id} battle={b} />)}
            </div>
            <InfiniteScroll 
              hasMore={!!hasNextPage} 
              isLoading={isFetchingNextPage} 
              onLoadMore={() => fetchNextPage()} 
            />
          </>
        )}
      </div>
    </AppShell>
  );
}

function TabButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`pb-4 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
        active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
}
