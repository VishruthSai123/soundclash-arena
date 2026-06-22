import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/layout/AppShell";
import { Bell } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications — SoundClash" }] }),
  component: Notifications,
});

function Notifications() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("notifications")
        .select("*, actor:profiles!notifications_actor_id_fkey(username,display_name,avatar_url,verified)")
        .order("created_at", { ascending: false }).limit(50);
      setItems(data ?? []);
      setLoading(false);
      await supabase.from("notifications").update({ read: true }).eq("read", false);
    })();
  }, []);

  return (
    <AppShell>
      <div className="px-4 lg:px-8 py-6 max-w-2xl mx-auto">
        <h1 className="text-3xl font-display font-bold mb-6 flex items-center gap-3"><Bell className="h-6 w-6 text-primary" /> Notifications</h1>
        {loading ? <p className="text-muted-foreground">Loading...</p> : items.length === 0 ? (
          <div className="card-surface p-12 text-center text-muted-foreground">No notifications yet.</div>
        ) : (
          <div className="card-surface divide-y divide-border">
            {items.map((n) => (
              <div key={n.id} className={`p-4 flex items-center gap-4 ${!n.read ? "bg-primary/5" : ""}`}>
                <div className="h-10 w-10 rounded-full bg-surface-elevated grid place-items-center text-sm font-semibold">
                  {n.actor?.avatar_url ? <img src={n.actor.avatar_url} className="w-full h-full rounded-full object-cover" /> : (n.actor?.display_name ?? "?").slice(0, 1)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm"><span className="font-semibold">{n.actor?.display_name ?? "Someone"}</span> {labelFor(n.type)}</p>
                  <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

function labelFor(t: string) {
  switch (t) {
    case "follow": return "followed you";
    case "like": return "liked your track";
    case "comment": return "commented on your track";
    case "repost": return "reposted your track";
    case "battle_invite": return "challenged you to a battle";
    case "battle_accepted": return "accepted your battle";
    case "battle_result": return "battle ended";
    default: return "interacted with you";
  }
}
