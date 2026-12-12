import { requireAdmin } from "@/lib/auth";
import { analytics } from "@/lib/services/admin";
import { Card } from "@/components/ui/card";
import { AdminCharts } from "@/components/admin-charts";
export default async function AdminHome() {
  await requireAdmin();
  const a = await analytics();
  const tiles: [string, number | string | null][] = [["Registered users", a.users], ["Verified users", a.verified_users], ["Lost reports", a.lost], ["Found reports", a.found], ["Active reports", a.active],
    ["Potential matches", a.matches], ["Pending connection requests", a.pending_requests], ["Recovered items", a.recovered], ["Flagged reports", a.flagged], ["Awaiting moderation", a.awaiting_moderation], ["Open moderation reports", a.open_moderation_reports],
    ["Recovery success rate", a.recovery_rate == null ? "—" : `${a.recovery_rate}%`], ["Avg. days to recovery", a.avg_days_to_recovery ?? "—"]];
  return (
    <div className="space-y-6"><div><p className="eyebrow text-accent">Admin console</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Overview</h1></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{tiles.map(([k, v]) => <Card key={k} className="hover-lift p-4 transition-colors hover:border-accent/30"><p className="font-display text-3xl font-bold tracking-tight">{v ?? 0}</p><p className="text-sm text-muted-foreground">{k}</p></Card>)}</div>
      <AdminCharts a={a} /></div>
  );
}
