import Image from "next/image";
import Link from "next/link";
import { MapPin, CalendarDays, ImageOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyArt, type EmptyArtKind } from "@/components/empty-art";
import { statusLabel, statusTone, type ReportStatus, type ReportType } from "@/lib/status";
import { categoryLabel } from "@/lib/constants";
import { formatDate, formatDateTime, imageUrl } from "@/lib/utils";

export const StatusBadge = ({ status, type }: { status: ReportStatus; type?: ReportType }) => <Badge tone={statusTone(status)}>{statusLabel(status, type)}</Badge>;

export type CardReport = { id: string; report_number: string; type: ReportType; item_name: string; category: string; description?: string | null; color?: string | null; event_date: string | Date; location: string; image_path?: string | null; status: ReportStatus };
export function ReportCard({ r }: { r: CardReport }) {
  const img = imageUrl(r.image_path);
  return (
    <Card className="group hover-lift flex h-full flex-col overflow-hidden motion-safe:hover:-translate-y-1">
      <div className="relative grid h-40 place-items-center overflow-hidden bg-surface2">
        {img ? <Image unoptimized src={img} alt={`Photo of ${r.item_name}`} fill className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" sizes="(max-width:768px) 100vw, 33vw" /> : <ImageOff className="h-8 w-8 text-muted-foreground" aria-hidden />}
        <Badge tone={r.type === "lost" ? "warn" : "success"} className="absolute left-3 top-3 bg-card/90 backdrop-blur">{r.type === "lost" ? "Lost" : "Found"}</Badge>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2"><h3 className="font-semibold leading-tight">{r.item_name}</h3><span className="font-mono text-[11px] text-muted-foreground">{r.report_number}</span></div>
        <p className="text-xs text-muted-foreground">{categoryLabel(r.category)}{r.color ? ` · ${r.color}` : ""}</p>
        {r.description && <p className="line-clamp-2 text-sm text-muted-foreground">{r.description}</p>}
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" aria-hidden />{r.location}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" aria-hidden />{formatDate(r.event_date)}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2"><StatusBadge status={r.status} type={r.type} /><Link href={`/reports/${r.id}`} className="text-sm font-semibold text-accent hover:underline">View details</Link></div>
      </div>
    </Card>
  );
}

export type HistoryRow = { id: string; from_status: ReportStatus | null; to_status: ReportStatus; reason: string | null; created_at: string | Date };
export function Timeline({ rows, type }: { rows: HistoryRow[]; type: ReportType }) {
  return (
    <ol className="relative space-y-4 border-l-2 border-accent/40 pl-5" aria-label="Status timeline">
      {rows.map((h, i) => (
        <li key={h.id} className="animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
          <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-accent ring-4 ring-background" aria-hidden />
          <p className="text-sm font-semibold">{statusLabel(h.to_status, type)}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(h.created_at)}{h.reason ? ` — ${h.reason}` : ""}</p>
        </li>
      ))}
    </ol>
  );
}

export const Empty = ({ title, hint, art = "default", children }: { title: string; hint?: string; art?: EmptyArtKind; children?: React.ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-border bg-surface/40 p-8 text-center sm:p-10">
    <EmptyArt kind={art} />
    <p className="font-semibold">{title}</p>
    {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p>}
    {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
  </div>
);
