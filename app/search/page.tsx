import Link from "next/link";
import type { Prisma, ItemReport } from "@prisma/client";
import { getPublicUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ReportCard, Empty } from "@/components/status";
import { StaggerList } from "@/components/public-motion";
import { SiteHeader, Footer } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { CATEGORIES } from "@/lib/constants";

export const metadata = { title: "Search lost & found items" };

const PER = 12;
const ACTIVE = ["searching", "match_found", "connection_requested", "connection_accepted", "verification", "ready_for_handover"] as const;
const has = (v: string) => ({ contains: v, mode: "insensitive" as const });

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [user, sp] = await Promise.all([getPublicUser(), searchParams]);
  const page = Math.max(1, Number(sp.page) || 1);
  const and: Prisma.ItemReportWhereInput[] = [];
  const words = (sp.q ?? "").trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 6);
  for (const w of words) and.push({ OR: [{ item_name: has(w) }, { description: has(w) }, { brand: has(w) }, { color: has(w) }, { location: has(w) }, { distinguishing_features: has(w) }] });
  if (sp.color) and.push({ color: has(sp.color) });
  if (sp.brand) and.push({ brand: has(sp.brand) });
  if (sp.location) and.push({ location: has(sp.location) });
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) and.push({ event_date: { gte: new Date(sp.from) } });
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) and.push({ event_date: { lte: new Date(sp.to) } });
  const where: Prisma.ItemReportWhereInput = { status: { in: [...ACTIVE] }, moderation: { in: ["pending", "approved"] }, AND: and,
    ...(sp.type === "lost" || sp.type === "found" ? { type: sp.type } : {}), ...(sp.category && CATEGORIES.some((c) => c[0] === sp.category) ? { category: sp.category } : {}) };
  let rows: ItemReport[] = []; let total = 0; let failed = false;
  try { [rows, total] = await Promise.all([prisma.itemReport.findMany({ where, orderBy: { created_at: sp.sort === "oldest" ? "asc" : "desc" }, skip: (page - 1) * PER, take: PER }), prisma.itemReport.count({ where })]); } catch (e) { console.error(e); failed = true; }
  const pages = Math.max(1, Math.ceil(total / PER));
  const qs = (n: number) => { const p = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]); p.set("page", String(n)); return `/search?${p}`; };

  return (
    <>
      <SiteHeader user={user} />
      <main id="main" className="ambient">
        <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div>
            <p className="eyebrow text-accent">Browse</p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Search <span className="text-gradient">items</span></h1>
            {!user && (
              <p className="mt-2 text-sm text-muted-foreground">
                Browse listings as a guest. <Link href="/login?notice=login&next=/search" className="font-medium text-accent underline underline-offset-4">Log in</Link> to open a full report, post an item, or contact the finder.
              </p>
            )}
          </div>

          <form className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4" role="search">
            <Input name="q" defaultValue={sp.q} placeholder="Keywords or item name" aria-label="Keywords" className="lg:col-span-2" />
            <Select name="type" defaultValue={sp.type ?? ""} aria-label="Lost or found"><option value="">Lost &amp; found</option><option value="lost">Lost</option><option value="found">Found</option></Select>
            <Select name="category" defaultValue={sp.category ?? ""} aria-label="Category"><option value="">All categories</option>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
            <Input name="color" defaultValue={sp.color} placeholder="Colour" aria-label="Colour" /><Input name="brand" defaultValue={sp.brand} placeholder="Brand" aria-label="Brand" />
            <Input name="location" defaultValue={sp.location} placeholder="Campus location" aria-label="Location" />
            <Select name="sort" defaultValue={sp.sort ?? "newest"} aria-label="Sort"><option value="newest">Newest</option><option value="oldest">Oldest</option></Select>
            <Input name="from" type="date" defaultValue={sp.from} aria-label="From date" /><Input name="to" type="date" defaultValue={sp.to} aria-label="To date" />
            <Button type="submit">Search</Button><Link href="/search" className="grid place-items-center text-sm text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-accent">Clear filters</Link>
          </form>

          {failed ? <p role="alert" className="text-sm text-destructive">Search failed. Please try again.</p>
            : rows.length === 0 ? <Empty art="search" title="No items match your search" hint="Try fewer filters, or report the item so we can match it later." />
            : <><p className="text-sm text-muted-foreground">{total} result{total === 1 ? "" : "s"}</p>
              <StaggerList className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{rows.map((r) => <ReportCard key={r.id} r={r} />)}</StaggerList>
              <nav aria-label="Pagination" className="flex items-center justify-between text-sm">{page > 1 ? <Link href={qs(page - 1)} className="text-accent underline underline-offset-4">Previous</Link> : <span />}<span className="text-muted-foreground">Page {page} of {pages}</span>{page < pages ? <Link href={qs(page + 1)} className="text-accent underline underline-offset-4">Next</Link> : <span />}</nav></>}
        </div>
      </main>
      <Footer />
    </>
  );
}
