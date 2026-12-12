import { requireAdmin } from "@/lib/auth";
import { getSystemStatus } from "@/lib/system-status";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminSystem() {
  await requireAdmin();
  const s = await getSystemStatus();
  const tone = !s.ok ? "danger" : s.ready ? "success" : "warn";
  const label = !s.ok ? "Database unreachable" : s.ready ? "Ready" : "Degraded";
  const environment: [string, string][] = [
    ["Environment", s.environment.node_env],
    ["Runtime", s.environment.runtime],
    ["Region", s.environment.region ?? "—"],
    ["Public URL", s.environment.site_url ?? "—"],
  ];
  const missing = s.checks.filter((c) => c.required && !c.ok);

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow text-accent">Admin console</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">System status</h1>
        <p className="mt-2 text-sm text-muted-foreground">Live configuration check for this deployment. Only whether a setting is present is shown; secret values are never displayed.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Overall</p>
          <p className="mt-2"><Badge tone={tone}>{label}</Badge></p>
          <p className="mt-2 text-xs text-muted-foreground">Checked {formatDateTime(s.checked_at)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted-foreground">Database</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight">{s.database.ok ? `${s.database.latency_ms} ms` : "—"}</p>
          <p className="mt-1 text-xs text-muted-foreground">{s.database.ok ? "Query succeeded" : "Connection failed"}</p>
        </Card>
        {environment.slice(1, 3).map(([k, v]) => (
          <Card key={k} className="p-4">
            <p className="text-sm text-muted-foreground">{k}</p>
            <p className="mt-2 truncate font-medium" title={v}>{v}</p>
          </Card>
        ))}
      </div>

      {missing.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-500/5 p-4">
          <p className="font-medium">Production requirements still missing</p>
          <p className="mt-1 text-sm text-muted-foreground">{missing.map((c) => c.label).join(", ")}. Follow the checklist in <code className="rounded bg-muted px-1 py-0.5">docs/VERCEL.md</code> before going live.</p>
        </Card>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
        <table className="data-table">
          <thead><tr>{["Setting", "State", "Status", "Required"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {s.checks.map((c) => (
              <tr key={c.id}>
                <td className="p-3 font-medium">{c.label}</td>
                <td className="p-3 text-muted-foreground">{c.value}</td>
                <td className="p-3"><Badge tone={c.ok ? "success" : c.required ? "danger" : "warn"}>{c.ok ? "Configured" : c.required ? "Missing" : "Optional"}</Badge></td>
                <td className="p-3 text-muted-foreground">{c.required ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Card className="p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Health endpoint</p>
        <p className="mt-1">Uptime monitors and post-deploy smoke tests can call <code className="rounded bg-muted px-1 py-0.5">/api/health</code>. It returns <strong>200</strong> when the database is reachable and <strong>503</strong> when it is not, plus the same non-secret checks shown here.</p>
      </Card>
    </div>
  );
}
