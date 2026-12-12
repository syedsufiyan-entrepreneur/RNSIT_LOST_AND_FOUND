import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { aiConfigured } from "@/lib/ai";
import { ReportForm } from "@/components/report-form";
export default async function ReportPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (type !== "lost" && type !== "found") notFound();
  await requireUser();
  return (
    <div className="mx-auto max-w-3xl space-y-4"><div><p className="eyebrow text-accent">{type === "lost" ? "Lost item" : "Found item"}</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">{type === "lost" ? <>Report a lost <span className="text-gradient">item</span></> : <>Report a found <span className="text-gradient">item</span></>}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Fields visible to others: item details, colour, brand, campus location and date. Private notes stay private.</p></div>
      <ReportForm type={type} aiEnabled={aiConfigured()} /></div>
  );
}
