import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth, useProfile } from "@/lib/auth";
import { ShieldAlert, Users, Music, Swords, Flag, Trash2, Ban, CheckCircle, Scale, AlertTriangle, Search, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin Panel — Soniq" }] }),
  component: AdminDashboard,
});

function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useProfile(user?.id);
  const navigate = useNavigate();

  const [reports, setReports] = useState<any[]>([]);
  const [appeals, setAppeals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!authLoading && !profileLoading && profile && !profile.is_admin) {
      navigate({ to: "/" });
    }
  }, [profile, authLoading, profileLoading, navigate]);

  useEffect(() => {
    if (profile?.is_admin) {
      fetchAdminData();
    }
  }, [profile]);

  async function fetchAdminData() {
    setLoading(true);
    // Fetch open reports
    const { data: reportData } = await supabase
      .from('reports')
      .select('*')
      .eq('status', 'open')
      .order('created_at', { ascending: false });
    
    // Fetch pending appeals
    const { data: appealData } = await supabase
      .from('appeals')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (reportData) setReports(reportData);
    if (appealData) setAppeals(appealData);
    setLoading(false);
  }

  async function handleTakeDown(trackId: string) {
    if (!confirm('Are you sure you want to take down this track?')) return;
    const reason = prompt('Enter takedown reason:');
    if (!reason) return;

    await supabase.rpc('admin_remove_track', {
      _admin_id: user?.id,
      _track_id: trackId,
      _reason: reason
    });
    alert('Track taken down successfully.');
    fetchAdminData();
  }

  async function handleSuspend(userId: string) {
    if (!confirm('Are you sure you want to suspend this user?')) return;
    const reason = prompt('Enter suspension reason:');
    if (!reason) return;
    const daysStr = prompt('Enter duration in days (0 for permanent):', '7');
    const days = parseInt(daysStr || '7', 10);

    await supabase.rpc('admin_suspend_user', {
      _admin_id: user?.id,
      _target_user_id: userId,
      _reason: reason,
      _duration_days: days
    });
    alert('User suspended successfully.');
    fetchAdminData();
  }

  async function handleVerify(userId: string) {
    if (!confirm('Approve verification badge for this user?')) return;
    await supabase.rpc('admin_verify_user', {
      _admin_id: user?.id,
      _target_user_id: userId
    });
    alert('User verified.');
  }

  async function searchUsers() {
    if (!searchQuery.trim()) return;
    setSearching(true);
    const { data } = await supabase
      .from('profiles')
      .select('id, username, display_name, is_suspended, verified')
      .or(`username.ilike.%${searchQuery}%,display_name.ilike.%${searchQuery}%`)
      .limit(10);
    setSearchResults(data || []);
    setSearching(false);
  }

  if (authLoading || profileLoading) {
    return <div className="h-screen w-full flex items-center justify-center bg-background"><div className="animate-pulse w-8 h-8 rounded-full bg-primary/50" /></div>;
  }

  if (!profile || !profile.is_admin) {
    return null;
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-8 text-primary">
          <ShieldAlert className="h-8 w-8" />
          <h1 className="text-3xl font-display font-bold text-foreground">Admin Ecosystem Control</h1>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard title="Open Reports" value={reports.length.toString()} icon={Flag} textClass="text-destructive" />
          <StatCard title="Pending Appeals" value={appeals.length.toString()} icon={Scale} textClass="text-yellow-500" />
          <StatCard title="Total Tracks" value="—" icon={Music} />
          <StatCard title="Total Users" value="—" icon={Users} />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <section className="bg-surface border border-border rounded-xl p-6">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-destructive" />
                Moderation Queue
              </h2>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading queue...</p>
              ) : reports.length === 0 ? (
                <p className="text-sm text-muted-foreground">The queue is clean.</p>
              ) : (
                <div className="space-y-4">
                  {reports.map((report) => (
                    <div key={report.id} className="p-4 rounded-lg bg-surface-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-sm">{report.reason}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Target {report.target_type}: <span className="font-mono text-[10px]">{report.target_id}</span>
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {report.target_type === 'track' && (
                          <button onClick={() => handleTakeDown(report.target_id)} className="px-3 py-1.5 rounded-md bg-destructive/10 text-destructive text-xs font-semibold hover:bg-destructive hover:text-white flex items-center gap-1">
                            <Trash2 className="h-3 w-3" /> Takedown
                          </button>
                        )}
                        {report.target_type === 'user' && (
                          <button onClick={() => handleSuspend(report.target_id)} className="px-3 py-1.5 rounded-md bg-destructive/10 text-destructive text-xs font-semibold hover:bg-destructive hover:text-white flex items-center gap-1">
                            <Ban className="h-3 w-3" /> Suspend
                          </button>
                        )}
                        <button className="px-3 py-1.5 rounded-md border border-border text-xs font-semibold hover:bg-surface">Dismiss</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-surface border border-border rounded-xl p-6">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Scale className="h-5 w-5 text-yellow-500" />
                Appeals Board
              </h2>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading appeals...</p>
              ) : appeals.length === 0 ? (
                <p className="text-sm text-muted-foreground">No pending appeals.</p>
              ) : (
                <div className="space-y-4">
                  {appeals.map((appeal) => (
                    <div key={appeal.id} className="p-4 rounded-lg bg-surface-elevated flex flex-col gap-2">
                      <div className="flex justify-between">
                        <p className="font-semibold text-sm">Appeal for {appeal.target_type}</p>
                        <span className="text-xs px-2 py-1 bg-yellow-500/10 text-yellow-500 rounded-md">Pending</span>
                      </div>
                      <p className="text-sm text-muted-foreground bg-surface p-3 rounded border border-border">"{appeal.reason}"</p>
                      <div className="flex gap-2 mt-2">
                        <button className="px-3 py-1.5 rounded-md bg-primary/10 text-primary text-xs font-semibold hover:bg-primary hover:text-white">Approve Appeal (Restore)</button>
                        <button className="px-3 py-1.5 rounded-md bg-destructive/10 text-destructive text-xs font-semibold hover:bg-destructive hover:text-white">Reject Appeal</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="space-y-6">
            <section className="bg-surface border border-border rounded-xl p-6">
              <h2 className="text-lg font-bold mb-4">Direct Actions</h2>
              <div className="space-y-2">
                <button onClick={() => {
                  const id = prompt("Enter User ID to suspend:");
                  if (id) handleSuspend(id);
                }} className="w-full text-left px-4 py-3 rounded-lg hover:bg-surface-elevated transition-colors text-sm font-medium flex items-center gap-3">
                  <Ban className="h-4 w-4 text-destructive" /> Direct User Suspension
                </button>
                <button onClick={() => {
                  const id = prompt("Enter Track ID to takedown:");
                  if (id) handleTakeDown(id);
                }} className="w-full text-left px-4 py-3 rounded-lg hover:bg-surface-elevated transition-colors text-sm font-medium flex items-center gap-3">
                  <Trash2 className="h-4 w-4 text-destructive" /> Direct Track Takedown
                </button>
                <button onClick={() => {
                  const id = prompt("Enter User ID to verify:");
                  if (id) handleVerify(id);
                }} className="w-full text-left px-4 py-3 rounded-lg hover:bg-surface-elevated transition-colors text-sm font-medium flex items-center gap-3">
                  <CheckCircle className="h-4 w-4 text-primary" /> Grant Verification Badge
                </button>
                <button className="w-full text-left px-4 py-3 rounded-lg hover:bg-surface-elevated transition-colors text-sm font-medium flex items-center gap-3">
                  <ShieldAlert className="h-4 w-4 text-yellow-500" /> Issue Copyright Strike
                </button>
              </div>
            </section>

            <section className="bg-surface border border-border rounded-xl p-6">
              <h2 className="text-lg font-bold mb-4">User Search</h2>
              <div className="flex gap-2 mb-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && searchUsers()}
                    placeholder="Search by username..." 
                    className="w-full pl-9 pr-4 py-2 text-sm bg-background border border-border rounded-lg outline-none focus:border-primary"
                  />
                </div>
                <button onClick={searchUsers} disabled={searching} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium">
                  {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
                </button>
              </div>

              {searchResults.length > 0 && (
                <div className="space-y-2">
                  {searchResults.map(result => (
                    <div key={result.id} className="p-3 bg-background border border-border rounded-lg text-sm flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{result.display_name} <span className="text-muted-foreground font-normal">@{result.username}</span></span>
                        {result.is_suspended && <span className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded">Suspended</span>}
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono truncate mb-2">{result.id}</div>
                      <div className="flex gap-2">
                        <button onClick={() => handleSuspend(result.id)} className="flex-1 bg-destructive/10 text-destructive py-1.5 rounded text-xs font-semibold hover:bg-destructive hover:text-white transition-colors">
                          Suspend
                        </button>
                        <button onClick={() => handleVerify(result.id)} disabled={result.verified} className="flex-1 bg-primary/10 text-primary py-1.5 rounded text-xs font-semibold hover:bg-primary hover:text-white transition-colors disabled:opacity-50">
                          {result.verified ? "Verified" : "Verify"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function StatCard({ title, value, icon: Icon, textClass = "" }: { title: string, value: string, icon: any, textClass?: string }) {
  return (
    <div className="bg-surface border border-border rounded-xl p-6">
      <div className="flex items-center gap-3 text-muted-foreground mb-3">
        <Icon className="h-5 w-5" />
        <span className="text-sm font-medium">{title}</span>
      </div>
      <p className={`text-3xl font-bold ${textClass}`}>{value}</p>
    </div>
  );
}
