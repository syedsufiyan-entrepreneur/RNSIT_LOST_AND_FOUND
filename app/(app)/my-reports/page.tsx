import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ReportCard, Empty } from "@/components/status";
import { StaggerList } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
export default async function MyReports() {
  const user = await requireUser();
  const data = await prisma.itemReport.findMany({ where: { user_id: user.id }, orderBy: { created_at: "desc" } });
  return (
    <div className="space-y-6"><div><p className="eyebrow text-accent">Your items</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">My <span className="text-gradient">reports</span></h1></div>
      {data.length ? <StaggerList className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{data.map((r) => <ReportCard key={r.id} r={r} />)}</StaggerList>
        : <Empty art="reports" title="You have not reported anything yet" hint="Lost something or found something? Start here."><Link href="/report/lost" className={buttonVariants()}>Report lost</Link><Link href="/report/found" className={buttonVariants({ variant: "accent" })}>Report found</Link></Empty>}</div>
  );
}
