import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Camera, Check, Loader2, Music } from "lucide-react";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Welcome — SoundClash" }] }),
  component: Onboarding,
});

const GENRES = ["Hip Hop", "R&B", "Pop", "Electronic", "Rock", "Indie", "Afrobeats", "Latin", "Jazz", "Classical", "Lo-fi", "Drill", "House", "Techno", "Soul"];

function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [userId, setUserId] = useState<string | null>(null);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");

  const [bio, setBio] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      setUserId(data.user.id);
      // If already onboarded, skip
      supabase.from("profiles").select("onboarding_completed, username").eq("id", data.user.id).maybeSingle().then(({ data: p }) => {
        if (p?.onboarding_completed) navigate({ to: "/" });
        if (p?.username) setUsername(p.username);
      });
    });
  }, [navigate]);

  // Username check (debounced)
  useEffect(() => {
    const handle = username.trim().toLowerCase();
    if (!handle) return setUsernameStatus("idle");
    if (!/^[a-z0-9_]{3,20}$/.test(handle)) return setUsernameStatus("invalid");
    setUsernameStatus("checking");
    const t = setTimeout(async () => {
      const { data } = await supabase.from("profiles").select("id").ilike("username", handle).neq("id", userId ?? "").maybeSingle();
      setUsernameStatus(data ? "taken" : "available");
    }, 400);
    return () => clearTimeout(t);
  }, [username, userId]);

  function pickAvatar(file: File) {
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  function toggleGenre(g: string) {
    setGenres((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : cur.length >= 5 ? cur : [...cur, g]));
  }

  async function finish() {
    if (!userId) return;
    setSaving(true);
    try {
      let avatar_url: string | null = null;
      if (avatarFile) {
        const ext = avatarFile.name.split(".").pop() ?? "jpg";
        const path = `${userId}/avatar.${ext}`;
        const { error: upErr } = await supabase.storage.from("avatars").upload(path, avatarFile, { upsert: true, contentType: avatarFile.type });
        if (upErr) throw upErr;
        const { data: signed } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60 * 24 * 365);
        avatar_url = signed?.signedUrl ?? null;
      }
      const { error } = await supabase.from("profiles").update({
        username: username.trim().toLowerCase(),
        display_name: username.trim(),
        bio: bio.trim() || null,
        genres,
        avatar_url,
        onboarding_completed: true,
      }).eq("id", userId);
      if (error) throw error;
      toast.success("Profile ready!");
      navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  const canNext =
    (step === 1) ||
    (step === 2 && usernameStatus === "available") ||
    (step === 3 && genres.length >= 1);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        {/* progress */}
        <div className="flex items-center gap-2 mb-10">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={`h-1 flex-1 rounded-full transition-colors ${n <= step ? "bg-primary" : "bg-border"}`} />
          ))}
        </div>

        {step === 1 && (
          <div className="text-center">
            <h1 className="text-3xl font-display font-bold">Add a profile photo</h1>
            <p className="mt-2 text-sm text-muted-foreground">Pick something that represents you.</p>
            <label className="mt-10 mx-auto block w-40 h-40 rounded-full bg-surface border-2 border-dashed border-border cursor-pointer overflow-hidden relative hover-lift">
              {avatarPreview ? (
                <img src={avatarPreview} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full grid place-items-center text-muted-foreground"><Camera className="h-8 w-8" /></div>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && pickAvatar(e.target.files[0])} />
            </label>
            <p className="mt-4 text-xs text-muted-foreground">PNG or JPG, up to 5MB</p>
          </div>
        )}

        {step === 2 && (
          <div>
            <h1 className="text-3xl font-display font-bold text-center">Choose your username</h1>
            <p className="mt-2 text-sm text-muted-foreground text-center">This is how artists will find you.</p>
            <div className="mt-10">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
                <input
                  value={username} onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface pl-9 pr-12 py-3 outline-none focus:border-primary transition-colors"
                  placeholder="yourname" autoCapitalize="off" autoCorrect="off"
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  {usernameStatus === "checking" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                  {usernameStatus === "available" && <Check className="h-4 w-4 text-primary" />}
                </div>
              </div>
              <p className="mt-2 text-xs h-4">
                {usernameStatus === "taken" && <span className="text-destructive">Username taken</span>}
                {usernameStatus === "invalid" && <span className="text-muted-foreground">3–20 chars, letters/numbers/underscores</span>}
                {usernameStatus === "available" && <span className="text-primary">Available</span>}
              </p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h1 className="text-3xl font-display font-bold text-center">Your sound</h1>
            <p className="mt-2 text-sm text-muted-foreground text-center">Pick up to 5 genres and add a quick bio.</p>
            <div className="mt-8 flex flex-wrap gap-2">
              {GENRES.map((g) => {
                const active = genres.includes(g);
                return (
                  <button key={g} type="button" onClick={() => toggleGenre(g)}
                    className={`px-4 py-2 rounded-full text-sm border transition-colors ${active ? "bg-primary text-primary-foreground border-primary" : "border-border hover:border-muted-foreground"}`}>
                    {g}
                  </button>
                );
              })}
            </div>
            <textarea
              value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} rows={3}
              placeholder="Tell people about your music (optional)"
              className="mt-6 w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm outline-none focus:border-primary resize-none"
            />
          </div>
        )}

        {step === 4 && (
          <div className="text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-primary/15 grid place-items-center"><Music className="h-7 w-7 text-primary" /></div>
            <h1 className="mt-6 text-3xl font-display font-bold">You're all set</h1>
            <p className="mt-2 text-sm text-muted-foreground">Welcome to SoundClash. Time to make some noise.</p>
            <div className="mt-10 card-surface p-6 text-left">
              <div className="flex items-center gap-4">
                {avatarPreview ? <img src={avatarPreview} className="h-14 w-14 rounded-full object-cover" /> : <div className="h-14 w-14 rounded-full bg-surface-elevated" />}
                <div>
                  <p className="font-semibold">@{username}</p>
                  <p className="text-xs text-muted-foreground">{genres.join(" · ")}</p>
                </div>
              </div>
              {bio && <p className="mt-4 text-sm text-muted-foreground">{bio}</p>}
            </div>
          </div>
        )}

        <div className="mt-12 flex gap-3">
          {step > 1 && (
            <button onClick={() => setStep(step - 1)} className="flex-1 rounded-full border border-border py-3 text-sm font-semibold">
              Back
            </button>
          )}
          {step < 4 ? (
            <button onClick={() => setStep(step + 1)} disabled={!canNext}
              className="flex-1 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40">
              Continue
            </button>
          ) : (
            <button onClick={finish} disabled={saving}
              className="flex-1 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40 flex items-center justify-center gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Enter SoundClash
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
