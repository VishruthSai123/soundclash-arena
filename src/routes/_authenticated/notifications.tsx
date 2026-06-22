import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Avatar } from "@/components/layout/AppShell";
import { Bell, Swords, User, Play, MessageSquare, Repeat } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications — SoundClash" }] }),
  component: Notifications,
});

function Notifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("notifications")
        .select("*, actor:profiles!notifications_actor_id_fkey(username,display_name,avatar_url,verified)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    }
  });

  useEffect(() => {
    if (!user?.id) return;
    // Mark as read when opening the page
    const unreadIds = items.filter(n => !n.read).map(n => n.id);
    if (unreadIds.length > 0) {
      supabase.from("notifications").update({ read: true }).in("id", unreadIds).then(() => {
        // Invalidate badge to clear red dot
        queryClient.invalidateQueries({ queryKey: ["notifications-unread", user.id] });
      });
    }
  }, [items, user?.id, queryClient]);

  function getActionInfo(n: any) {
    if (n.type.startsWith("battle")) {
      return { 
        icon: Swords, 
        color: "text-primary", 
        actionLabel: "Open Battle", 
        link: `/battles/${n.battle_id}` 
      };
    }
    if (n.type === "follow") {
      return { 
        icon: User, 
        color: "text-accent", 
        actionLabel: "View Profile", 
        link: `/u/${n.actor?.username}` 
      };
    }
    if (n.type === "like") {
      return { 
        icon: Play, 
        color: "text-green-500", 
        actionLabel: "View Track", 
        link: `/track/${n.track_id}` 
      };
    }
    if (n.type === "comment") {
      return { 
        icon: MessageSquare, 
        color: "text-blue-500", 
        actionLabel: "View Track", 
        link: `/track/${n.track_id}` 
      };
    }
    if (n.type === "repost") {
      return { 
        icon: Repeat, 
        color: "text-purple-500", 
        actionLabel: "View Track", 
        link: `/track/${n.track_id}` 
      };
    }
    return { icon: Bell, color: "text-muted-foreground", actionLabel: null, link: "#" };
  }

  function labelFor(t: string) {
    switch (t) {
      case "follow": return "followed you";
      case "like": return "liked your track";
      case "comment": return "commented on your track";
      case "repost": return "reposted your track";
      case "battle_invite": return "challenged you to a battle";
      case "battle_accepted": return "accepted your battle challenge";
      case "battle_result": return "battle has ended! Check the results";
      default: return "interacted with you";
    }
  }

  return (
    <AppShell>
      <div className="px-4 lg:px-8 py-6 max-w-2xl mx-auto">
        <h1 className="text-3xl font-display font-bold mb-6 flex items-center gap-3">
          <Bell className="h-6 w-6 text-primary" /> Notifications
        </h1>
        {isLoading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : items.length === 0 ? (
          <div className="card-surface p-12 text-center text-muted-foreground">No notifications yet.</div>
        ) : (
          <div className="card-surface divide-y divide-border overflow-hidden">
            {items.map((n) => {
              const info = getActionInfo(n);
              const Icon = info.icon;
              return (
                <div key={n.id} className={`p-4 sm:p-5 flex flex-col sm:flex-row gap-4 transition-colors ${!n.read ? "bg-primary/5" : "hover:bg-surface-elevated"}`}>
                  
                  {/* Avatar & Icon Column */}
                  <div className="flex gap-3 shrink-0">
                    <div className="relative">
                      <Avatar url={n.actor?.avatar_url} fallback={n.actor?.display_name ?? n.actor?.username ?? "?"} size="md" />
                      <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-surface-elevated border border-border grid place-items-center">
                        <Icon className={`h-3 w-3 ${info.color}`} />
                      </div>
                    </div>
                  </div>

                  {/* Content Column */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm leading-relaxed text-foreground/90">
                      <Link to="/u/$username" params={{ username: n.actor?.username ?? "" }} className="font-bold hover:underline">
                        {n.actor?.display_name ?? n.actor?.username ?? "Someone"}
                      </Link>{" "}
                      {labelFor(n.type)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                    </p>
                  </div>

                  {/* Action Column */}
                  {info.actionLabel && (
                    <div className="shrink-0 pt-2 sm:pt-0">
                      <Link 
                        to={info.link as any}
                        className={`inline-block px-4 py-2 rounded-full text-xs font-bold transition-all ${
                          n.type.startsWith("battle") 
                            ? "bg-primary text-primary-foreground hover:opacity-90" 
                            : "border border-border text-foreground hover:bg-surface-elevated"
                        }`}
                      >
                        {info.actionLabel}
                      </Link>
                    </div>
                  )}

                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
