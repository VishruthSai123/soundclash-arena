import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "./layout/AppShell";
import { Search, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

export function CreateBattleDialog({ trigger, onCreated }: { trigger: React.ReactNode; onCreated?: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  
  const [search, setSearch] = useState("");
  const [opponent, setOpponent] = useState<any>(null);
  const [track, setTrack] = useState<any>(null);
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("24");

  // Step 1: Search opponents
  const { data: searchResults, isLoading: searching } = useQuery({
    queryKey: ["battle-search-opponents", search],
    enabled: step === 1 && search.length > 1,
    queryFn: async () => {
      const { data } = await supabase.from("profiles")
        .select("id,username,display_name,avatar_url")
        .ilike("username", `%${search}%`)
        .neq("id", user!.id)
        .limit(5);
      return data ?? [];
    }
  });

  // Step 2: Fetch own tracks
  const { data: myTracks, isLoading: loadingTracks } = useQuery({
    queryKey: ["battle-my-tracks", user?.id],
    enabled: step === 2 && !!user?.id,
    queryFn: async () => {
      const { data } = await supabase.from("tracks")
        .select("id,title,cover_url")
        .eq("user_id", user!.id)
        .eq("is_public", true);
      return data ?? [];
    }
  });

  const submit = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      
      const { data, error } = await supabase.from("battles").insert({
        challenger_id: user.id,
        opponent_id: opponent.id,
        challenger_track_id: track.id,
        title: title || `Battle: ${track.title}`,
        status: "pending",
        // duration is in hours, we will set starts_at/ends_at when opponent accepts
      }).select().single();

      if (error) throw error;

      // Notify opponent
      await supabase.from("notifications").insert({
        user_id: opponent.id,
        actor_id: user.id,
        type: "battle_invite",
        target_id: data.id,
        target_type: "battle"
      });

      return data;
    },
    onSuccess: (data) => {
      toast.success("Challenge sent!");
      setOpen(false);
      reset();
      if (onCreated) onCreated();
      queryClient.invalidateQueries({ queryKey: ["battles"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create battle");
    }
  });

  function reset() {
    setStep(1);
    setSearch("");
    setOpponent(null);
    setTrack(null);
    setTitle("");
    setDuration("24");
  }

  return (
    <Dialog open={open} onOpenChange={(val) => { setOpen(val); if (!val) reset(); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md border-border bg-surface text-foreground">
        <DialogHeader>
          <DialogTitle>Create Battle</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-2">Find opponent</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input 
                    value={search} onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background pl-10 pr-4 py-2 text-sm outline-none focus:border-primary"
                    placeholder="Search username..." autoFocus
                  />
                </div>
              </div>

              <div className="space-y-2 mt-4 min-h-[160px]">
                {searching ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Searching...</p>
                ) : search.length > 1 && searchResults?.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No users found</p>
                ) : (
                  searchResults?.map((u) => (
                    <button 
                      key={u.id}
                      onClick={() => { setOpponent(u); setStep(2); }}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-surface-elevated transition-colors text-left"
                    >
                      <Avatar url={u.avatar_url} fallback={u.display_name ?? u.username ?? "?"} size="md" />
                      <div>
                        <p className="text-sm font-semibold">{u.display_name ?? u.username}</p>
                        <p className="text-xs text-muted-foreground">@{u.username}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4 p-3 rounded-xl bg-surface-elevated">
                <span className="text-xs text-muted-foreground">Challenging:</span>
                <Avatar url={opponent.avatar_url} fallback={opponent.display_name ?? opponent.username ?? "?"} size="sm" />
                <span className="text-sm font-semibold">{opponent.display_name ?? opponent.username}</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-2">Select your track</label>
                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-2 custom-scrollbar">
                  {loadingTracks ? (
                    <p className="text-sm text-muted-foreground text-center py-4">Loading tracks...</p>
                  ) : myTracks?.length === 0 ? (
                    <div className="text-center py-4">
                      <p className="text-sm text-muted-foreground mb-2">You need to upload a track first.</p>
                      <button onClick={() => { setOpen(false); navigate({ to: "/upload" }); }} className="text-sm text-primary font-semibold">Go to upload</button>
                    </div>
                  ) : (
                    myTracks?.map((t) => (
                      <button 
                        key={t.id}
                        onClick={() => { setTrack(t); setStep(3); }}
                        className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-surface-elevated transition-colors text-left"
                      >
                        <div className="h-10 w-10 rounded overflow-hidden bg-surface-elevated shrink-0">
                          {t.cover_url && <img src={t.cover_url} className="w-full h-full object-cover" alt="" />}
                        </div>
                        <p className="text-sm font-medium truncate">{t.title}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
              <button onClick={() => setStep(1)} className="text-xs text-muted-foreground hover:text-foreground">Back</button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-2">Battle Title</label>
                <input 
                  value={title} onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm outline-none focus:border-primary"
                  placeholder={`Battle: ${track.title}`}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button onClick={() => setStep(2)} className="flex-1 rounded-full border border-border py-2 text-sm font-semibold">Back</button>
                <button 
                  onClick={() => submit.mutate()} 
                  disabled={submit.isPending}
                  className="flex-1 rounded-full bg-primary py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submit.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Send Challenge
                </button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
