import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth, useProfile, signOut } from "@/lib/auth";
import { Loader2, Camera, Trash2, Ban, Scale, Download } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Soniq" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = useAuth();
  const { profile } = useProfile(user?.id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [appeals, setAppeals] = useState<any[]>([]);
  const [appealReason, setAppealReason] = useState("");
  const [submittingAppeal, setSubmittingAppeal] = useState(false);

  useEffect(() => {
    if (user) {
      supabase.from('appeals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).then(({ data }) => {
        if (data) setAppeals(data);
      });
    }
  }, [user]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name ?? "");
      setUsername(profile.username ?? "");
      setBio(profile.bio ?? "");
      setAvatarPreview(profile.avatar_url ?? null);
      setCoverPreview(profile.cover_url ?? null);
    }
  }, [profile]);

  function onAvatar(f: File) {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(f.type)) {
      toast.error("Invalid image format. Please use JPG, PNG, or WEBP.");
      return;
    }
    if (f.size > 5242880) {
      toast.error("Avatar image too large. Max 5MB.");
      return;
    }
    setAvatar(f);
    setAvatarPreview(URL.createObjectURL(f));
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

  async function handleSave() {
    if (!user || !profile) return;
    setSubmitting(true);
    try {
      let newAvatarUrl = profile.avatar_url;
      let newCoverUrl = profile.cover_url;

      if (avatar) {
        const ext = avatar.name.split(".").pop() ?? "jpg";
        const path = `${user.id}/avatar_${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from("avatars").upload(path, avatar, { upsert: true });
        if (error) throw error;
        const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
        newAvatarUrl = data?.signedUrl ?? newAvatarUrl;
      }

      if (cover) {
        const ext = cover.name.split(".").pop() ?? "jpg";
        const path = `${user.id}/cover_${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from("covers").upload(path, cover, { upsert: true });
        if (error) throw error;
        const { data } = await supabase.storage.from("covers").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
        newCoverUrl = data?.signedUrl ?? newCoverUrl;
      }

      const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");

      const { error } = await supabase.from("profiles").update({
        display_name: displayName.trim() || null,
        username: cleanUsername,
        bio: bio.trim() || null,
        avatar_url: newAvatarUrl,
        cover_url: newCoverUrl,
      }).eq("id", user.id);

      if (error) {
        if (error.code === '23505') throw new Error("Username is already taken");
        throw error;
      }

      toast.success("Profile updated successfully");
      queryClient.invalidateQueries();
      navigate({ to: "/u/$username", params: { username: cleanUsername } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteAccount() {
    if (!confirm("Are you absolutely sure? This will delete all your tracks, comments, and profile data permanently. This cannot be undone.")) return;
    setDeleting(true);
    try {
      const { error } = await supabase.rpc('delete_user_account');
      if (error) throw error;
      
      await signOut();
      navigate({ to: "/" });
      toast.success("Account deleted permanently");
    } catch (err) {
      toast.error("Failed to delete account. You may need admin assistance.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleExportData() {
    if (!profile) return;
    try {
      const exportData = {
        profile,
        exportDate: new Date().toISOString()
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `soundclash_data_${profile.username}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("Data exported successfully");
    } catch (err) {
      toast.error("Failed to export data");
    }
  }

  async function submitAppeal() {
    if (!user || !appealReason.trim()) return;
    setSubmittingAppeal(true);
    try {
      const { error } = await supabase.from('appeals').insert({
        user_id: user.id,
        target_type: 'user',
        target_id: user.id,
        reason: appealReason.trim()
      });
      if (error) throw error;
      toast.success("Appeal submitted successfully");
      setAppealReason("");
      
      const { data } = await supabase.from('appeals').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
      if (data) setAppeals(data);
    } catch (err) {
      toast.error("Failed to submit appeal");
    } finally {
      setSubmittingAppeal(false);
    }
  }

  if (!profile) return <AppShell><div className="p-8">Loading...</div></AppShell>;

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto px-4 lg:px-8 py-8 lg:py-12">
        <h1 className="text-3xl font-display font-bold mb-8">Settings</h1>

        <div className="space-y-8">
          {/* Cover Photo */}
          <section>
            <h2 className="text-lg font-semibold mb-3">Cover Photo</h2>
            <label className="block relative h-40 bg-surface-elevated rounded-xl overflow-hidden cursor-pointer hover:opacity-90 transition-opacity group">
              {coverPreview && <img src={coverPreview} className="w-full h-full object-cover" alt="Cover" />}
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="h-8 w-8 text-white" />
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onCover(e.target.files[0])} />
            </label>
          </section>

          {/* Avatar */}
          <section>
            <h2 className="text-lg font-semibold mb-3">Profile Picture</h2>
            <div className="flex items-center gap-6">
              <label className="relative h-24 w-24 rounded-full bg-surface-elevated overflow-hidden cursor-pointer hover:opacity-90 transition-opacity group shrink-0">
                {avatarPreview ? <img src={avatarPreview} className="w-full h-full object-cover" alt="Avatar" /> : <div className="w-full h-full flex items-center justify-center text-2xl font-bold">{displayName?.charAt(0) || username?.charAt(0)}</div>}
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="h-6 w-6 text-white" />
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onAvatar(e.target.files[0])} />
              </label>
              <div className="text-sm text-muted-foreground">
                <p>Square image recommended.</p>
                <p>Max size: 5MB.</p>
              </div>
            </div>
          </section>

          {/* Basic Info */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">Profile Information</h2>
            
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Display Name</label>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} className="w-full bg-surface border border-border rounded-lg px-4 py-2.5 outline-none focus:border-primary" />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Username</label>
              <input value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} className="w-full bg-surface border border-border rounded-lg px-4 py-2.5 outline-none focus:border-primary" />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={4} className="w-full bg-surface border border-border rounded-lg px-4 py-2.5 outline-none focus:border-primary resize-none" placeholder="Tell the world about yourself..." />
            </div>
          </section>

          {/* Save Button */}
          <div className="pt-4 border-t border-border">
            <button onClick={handleSave} disabled={submitting || !username.trim()} className="w-full sm:w-auto bg-primary text-primary-foreground px-8 py-3 rounded-full font-bold hover:scale-105 transition-transform disabled:opacity-50 flex items-center justify-center gap-2">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Saving..." : "Save Profile"}
            </button>
          </div>

          {/* Moderation & Appeals */}
          <section className="pt-12 mt-12 border-t border-border">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Scale className="h-5 w-5 text-yellow-500" /> Moderation & Appeals
            </h2>
            
            {(profile.is_suspended || (profile.copyright_strikes && profile.copyright_strikes > 0)) && (
              <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-6 mb-6">
                <h3 className="font-semibold text-destructive flex items-center gap-2 mb-2">
                  <Ban className="h-4 w-4" /> Account Restricted
                </h3>
                {profile.is_suspended && <p className="text-sm text-destructive/80 mb-1">Your account is currently suspended: {profile.suspension_reason}</p>}
                {profile.copyright_strikes ? <p className="text-sm text-destructive/80">You have {profile.copyright_strikes} copyright strikes.</p> : null}
              </div>
            )}

            <div className="bg-surface border border-border rounded-xl p-6">
              <h3 className="font-semibold mb-2">Submit an Appeal</h3>
              <p className="text-sm text-muted-foreground mb-4">If you believe a moderation action was taken in error, you can submit an appeal. Please provide detailed information.</p>
              <textarea 
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                placeholder="Explain why the action should be reversed..."
                className="w-full bg-background border border-border rounded-lg px-4 py-3 outline-none focus:border-primary resize-none mb-3"
                rows={4}
              />
              <button 
                onClick={submitAppeal}
                disabled={submittingAppeal || !appealReason.trim()}
                className="bg-surface-elevated hover:bg-accent px-6 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {submittingAppeal ? "Submitting..." : "Submit Appeal"}
              </button>

              {appeals.length > 0 && (
                <div className="mt-8 space-y-3">
                  <h4 className="text-sm font-semibold">Your Appeals</h4>
                  {appeals.map(a => (
                    <div key={a.id} className="p-3 bg-background rounded-lg border border-border flex justify-between items-center">
                      <p className="text-sm truncate pr-4 text-muted-foreground">"{a.reason}"</p>
                      <span className={`text-xs px-2 py-1 rounded-md ${a.status === 'approved' ? 'bg-primary/20 text-primary' : a.status === 'rejected' ? 'bg-destructive/20 text-destructive' : 'bg-yellow-500/20 text-yellow-500'}`}>
                        {a.status.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Account Data & Privacy */}
          <section className="pt-12 mt-12 border-t border-border">
            <h2 className="text-lg font-semibold text-destructive mb-4">Account Data & Privacy</h2>
            <div className="bg-surface border border-border rounded-xl p-6 mb-6">
              <h3 className="font-semibold mb-2">Export My Data</h3>
              <p className="text-sm text-muted-foreground mb-4">Download a copy of your personal data, including your profile information and preferences, in JSON format.</p>
              <button onClick={handleExportData} className="bg-surface-elevated hover:bg-accent px-6 py-2.5 rounded-lg font-medium transition-colors">
                Export Data
              </button>
            </div>

            <div className="bg-surface border border-destructive/20 rounded-xl p-6">
              <h3 className="font-semibold mb-2">Delete Account</h3>
              <p className="text-sm text-muted-foreground mb-6">Once you delete your account, there is no going back. All your tracks, battles, comments, and profile data will be permanently wiped.</p>
              <button onClick={handleDeleteAccount} disabled={deleting} className="bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground px-6 py-2.5 rounded-lg font-medium transition-colors flex items-center gap-2">
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {deleting ? "Deleting..." : "Permanently Delete Account"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
