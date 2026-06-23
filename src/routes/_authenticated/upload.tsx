import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/layout/AppShell";
import { Music, Image as ImageIcon, Loader2, Upload as UploadIcon } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/upload")({
  head: () => ({ meta: [{ title: "Upload — Soniq" }] }),
  component: UploadPage,
});

const GENRES = ["Hip Hop", "R&B", "Pop", "Electronic", "Rock", "Indie", "Afrobeats", "Latin", "Jazz", "Lo-fi", "Drill", "House", "Techno", "Soul"];

function UploadPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null)); }, []);

  const [audio, setAudio] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [description, setDescription] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function onAudio(f: File) {
    if (!['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp3', 'audio/aac', 'audio/ogg', 'audio/x-m4a', 'audio/mp4'].includes(f.type)) {
      toast.error("Invalid audio format. Please use MP3, WAV, OGG, or M4A.");
      return;
    }
    if (f.size > 15728640) {
      toast.error("Audio file too large. Max 15MB.");
      return;
    }
    setAudio(f);
    const a = new Audio(URL.createObjectURL(f));
    a.addEventListener("loadedmetadata", () => setDuration(Math.round(a.duration)));
  }
  function onCover(f: File) {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(f.type)) {
      toast.error("Invalid image format. Please use JPG, PNG, or WEBP.");
      return;
    }
    if (f.size > 5242880) {
      toast.error("Cover image too large. Max 5MB.");
      return;
    }
    setCover(f);
    setCoverPreview(URL.createObjectURL(f));
  }

  async function submit() {
    if (!userId || !audio || !cover || !title.trim()) { toast.error("Add audio, cover, and a title"); return; }
    setSubmitting(true);
    try {
      const trackId = crypto.randomUUID();
      const audioExt = audio.name.split(".").pop() ?? "mp3";
      const coverExt = cover.name.split(".").pop() ?? "jpg";
      const audioPath = `${userId}/${trackId}.${audioExt}`;
      const coverPath = `${userId}/${trackId}.${coverExt}`;

      const [{ error: aErr }, { error: cErr }] = await Promise.all([
        supabase.storage.from("tracks").upload(audioPath, audio, { contentType: audio.type, upsert: false }),
        supabase.storage.from("covers").upload(coverPath, cover, { contentType: cover.type, upsert: false }),
      ]);
      if (aErr) throw aErr; if (cErr) throw cErr;

      const [{ data: audioSigned }, { data: coverSigned }] = await Promise.all([
        supabase.storage.from("tracks").createSignedUrl(audioPath, 60 * 60 * 24 * 365 * 5),
        supabase.storage.from("covers").createSignedUrl(coverPath, 60 * 60 * 24 * 365 * 5),
      ]);

      const { error: insErr } = await supabase.from("tracks").insert({
        id: trackId, user_id: userId, title: title.trim(),
        audio_url: audioSigned?.signedUrl ?? "", cover_url: coverSigned?.signedUrl ?? null,
        duration_seconds: duration, genre: genre || null,
        description: description.trim() || null, lyrics: lyrics.trim() || null,
      });
      if (insErr) throw insErr;
      
      // Force refresh of queries
      queryClient.invalidateQueries();
      
      toast.success("Track published");
      navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="px-4 lg:px-8 py-6 max-w-3xl mx-auto">
        <h1 className="text-3xl font-display font-bold mb-2">Upload a track</h1>
        <p className="text-muted-foreground mb-8">Audio, cover art, and a title. The rest is optional.</p>

        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <FilePicker icon={Music} label="Audio file" accept="audio/*" file={audio} onPick={onAudio} hint={duration ? `${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, "0")}` : "MP3, WAV"} />
          <FilePicker icon={ImageIcon} label="Cover art" accept="image/*" file={cover} onPick={onCover} preview={coverPreview} hint="Square recommended" />
        </div>

        <div className="space-y-4 card-surface p-6">
          <Field label="Title" required>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="input" placeholder="Track title" />
          </Field>
          <Field label="Genre">
            <select value={genre} onChange={(e) => setGenre(e.target.value)} className="input">
              <option value="">Select genre</option>
              {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </Field>
          <Field label="Description">
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={3} className="input resize-none" placeholder="What's this track about?" />
          </Field>
          <Field label="Lyrics">
            <textarea value={lyrics} onChange={(e) => setLyrics(e.target.value)} maxLength={5000} rows={5} className="input resize-none" placeholder="Optional" />
          </Field>
        </div>

        <button onClick={submit} disabled={submitting || !audio || !cover || !title.trim()}
          className="mt-6 w-full rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground flex items-center justify-center gap-2 disabled:opacity-40">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadIcon className="h-4 w-4" />}
          {submitting ? "Publishing..." : "Publish track"}
        </button>
      </div>

      <style>{`.input { width:100%; background:var(--surface-elevated); border:1px solid var(--border); border-radius:0.75rem; padding:0.75rem 1rem; font-size:0.875rem; outline:none; transition:border-color .2s; } .input:focus { border-color:var(--primary); }`}</style>
    </AppShell>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground mb-2">{label}{required && <span className="text-primary ml-1">*</span>}</label>
      {children}
    </div>
  );
}

function FilePicker({ icon: Icon, label, accept, file, onPick, hint, preview }: { icon: any; label: string; accept: string; file: File | null; onPick: (f: File) => void; hint?: string; preview?: string | null }) {
  return (
    <label className="card-surface p-6 flex flex-col items-center justify-center text-center cursor-pointer hover-lift min-h-[180px] relative overflow-hidden">
      {preview ? <img src={preview} className="absolute inset-0 w-full h-full object-cover opacity-60" /> : null}
      <div className="relative">
        <Icon className="h-8 w-8 text-muted-foreground mx-auto" />
        <p className="mt-3 font-semibold text-sm">{file ? file.name : label}</p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </div>
      <input type="file" accept={accept} className="hidden" onChange={(e) => e.target.files?.[0] && onPick(e.target.files[0])} />
    </label>
  );
}
