import Link from "next/link";
import {
  BadgeCheck, FilePlus2, MessagesSquare, PackageCheck, PackageX, ShieldCheck, Sparkles, Users,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { getPublicUser } from "@/lib/auth";
import { SiteHeader, Footer } from "@/components/site-header";
import { HeroItem, HeroMotion, HeroOrbs } from "@/components/hero-motion";
import { Reveal, StaggerList } from "@/components/public-motion";
import { Faq } from "@/components/faq";
import { Empty } from "@/components/status";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CATEGORIES, categoryLabel } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";   // the public header reflects the current session
type Recent = { report_number: string; item_name: string; category: string; color: string | null; created_at: Date };

const FAQ: [string, string][] = [
  ["Who can use this?", "Only RNSIT students, faculty and staff with a verified @rnsit.ac.in email address."],
  ["Is my email shared with other people?", "No. Conversations happen inside the app and your college email is never shown to other users."],
  ["How do I prove an item is mine?", "A matching description is not enough. After a connection is accepted, verify ownership in chat using details only the owner would know, then meet in a public campus spot."],
  ["What does the match score mean?", "It ranks how similar two reports look (0–100). It is a guide, not proof of ownership."],
];
const STEPS = [
  { title: "Report", body: "Describe what you lost or found, add a photo and where it happened.", Icon: FilePlus2 },
  { title: "Match", body: "We compare reports and rank possible matches for you.", Icon: Sparkles },
  { title: "Chat", body: "Send a request. If accepted, you can message privately inside the app.", Icon: MessagesSquare },
  { title: "Handover", body: "Verify ownership, meet safely and confirm with a one-time code.", Icon: BadgeCheck },
] as const;

/** Renders the final word of a heading in the gradient accent. Only the last phrase gets the gradient. */
function Accent({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  const last = words.pop() ?? text;
  return <>{words.length > 0 ? `${words.join(" ")} ` : null}<span className="text-gradient">{last}</span></>;
}

export default async function Home() {
  const publicUser = await getPublicUser();
  const ACTIVE = ["searching", "match_found", "connection_requested", "connection_accepted", "verification", "ready_for_handover"] as const;
  const vis = { moderation: { in: ["pending", "approved"] as ("pending" | "approved")[] } };
  const recent = (type: "lost" | "found") => prisma.itemReport.findMany({ where: { type, ...vis, status: { in: [...ACTIVE] } }, orderBy: { created_at: "desc" }, take: 6, select: { report_number: true, item_name: true, category: true, color: true, created_at: true } });
  let s: Record<string, number> = { lost: 0, found: 0, recovered: 0, members: 0 }; let lost: Recent[] = []; let found: Recent[] = []; let dbError = false;
  try {
    const [l, f, rec, m, rl, rf] = await Promise.all([prisma.itemReport.count({ where: { type: "lost", ...vis } }), prisma.itemReport.count({ where: { type: "found", ...vis } }),
      prisma.itemReport.count({ where: { type: "lost", resolved_at: { not: null } } }), prisma.user.count(), recent("lost"), recent("found")]);
    s = { lost: l, found: f, recovered: rec, members: m }; lost = rl; found = rf;
  } catch (e) { console.error(e); dbError = true; }

  const stats = [
    { label: "Lost reports", value: s.lost, Icon: PackageX },
    { label: "Found reports", value: s.found, Icon: PackageCheck },
    { label: "Items recovered", value: s.recovered, Icon: BadgeCheck },
    { label: "Campus members", value: s.members, Icon: Users },
  ];

  const list = (id: string, title: string, rows: Recent[] | null) => (
    <section aria-labelledby={id} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="text-lg font-semibold"><Accent text={title} /></h2>
        <Link href="/search" className="text-sm font-medium text-accent hover:underline">See all</Link>
      </div>
      {rows?.length ? (
        <StaggerList className="space-y-3">
          {rows.map((r) => (
            <Card key={r.report_number} className="hover-lift flex items-center justify-between gap-3 p-4 motion-safe:hover:-translate-y-0.5">
              <div className="min-w-0">
                <p className="truncate font-medium">{r.item_name}</p>
                <p className="text-xs text-muted-foreground">{categoryLabel(r.category)}{r.color ? ` · ${r.color}` : ""} · {formatDate(r.created_at)}</p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{r.report_number}</span>
            </Card>
          ))}
        </StaggerList>
      ) : (
        <Empty art="search" title="Nothing reported yet" hint="Be the first to report an item and help a classmate." />
      )}
    </section>);

  return (
    <>
      <SiteHeader user={publicUser} />
      <main id="main">
        {dbError && <p role="alert" className="border-b border-amber-500/30 bg-amber-500/10 p-3 text-center text-sm text-amber-700 dark:text-amber-200">Database not reachable yet. Check DATABASE_URL and run <code className="font-mono">npm run db:push</code>.</p>}

        <section className="relative overflow-hidden border-b border-border bg-surface/30">
          <div aria-hidden className="hero-grid pointer-events-none absolute inset-0" />
          <HeroOrbs />
          <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:py-20 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <HeroMotion>
              <HeroItem delay={0}>
                <p className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Verified @rnsit.ac.in campus community
                </p>
                <h1 className="mt-6 text-balance font-display text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
                  Lost Something on Campus? Let&apos;s Find It <span className="text-gradient">Together.</span>
                </h1>
              </HeroItem>
              <HeroItem delay={80}>
                <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">Your campus community, connected to reunite you with the things that matter. Report lost belongings, discover found items, and connect securely with fellow RNSIT members.</p>
              </HeroItem>
              <HeroItem delay={160}>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/report/lost" className={buttonVariants({ size: "lg" })}>Report Lost Item</Link>
                  <Link href="/report/found" className={buttonVariants({ variant: "outline", size: "lg" })}>Report Found Item</Link>
                  <Link href="/search" className={buttonVariants({ variant: "ghost", size: "lg" })}>Search Items</Link>
                </div>
              </HeroItem>
              <HeroItem delay={240}>
                <p className="mt-4 text-sm text-muted-foreground">New here? <Link href="/register" className="text-foreground underline decoration-border underline-offset-4 hover:decoration-accent">Create an account</Link> · <Link href="/login" className="text-foreground underline decoration-border underline-offset-4 hover:decoration-accent">Student / Faculty Login</Link> · <Link href="/admin/login" className="text-foreground underline decoration-border underline-offset-4 hover:decoration-accent">Administrator Login</Link></p>
              </HeroItem>
            </HeroMotion>
            <div className="grid grid-cols-2 gap-3" aria-label="Live campus statistics">
              {stats.map(({ label, value, Icon }) => (
                <div
                  key={label}
                  className="hover-lift rounded-xl border border-border bg-surface/70 p-5 shadow-card backdrop-blur"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/15 text-accent"><Icon className="h-4 w-4" aria-hidden /></span>
                  <p className="mt-3 font-display text-3xl font-semibold tracking-tight">{value}</p>
                  <p className="text-sm text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="defer-render mx-auto max-w-7xl space-y-16 px-4 py-16">
          <Reveal className="grid gap-8 min-[700px]:grid-cols-2">
            {list("recent-lost", "Recently reported lost items", lost)}
            {list("recent-found", "Recently reported found items", found)}
          </Reveal>

          <section aria-labelledby="how">
            <Reveal className="max-w-2xl">
              <h2 id="how" className="text-2xl font-semibold sm:text-3xl"><Accent text="How it works" /></h2>
              <p className="mt-2 text-muted-foreground">Four calm steps from “I lost it” to a safe handover.</p>
            </Reveal>
            <div className="relative mt-8">
              <div className="pointer-events-none absolute left-6 right-6 top-7 hidden h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent md:block" aria-hidden />
              <ol className="grid gap-4 md:grid-cols-4">
                {STEPS.map(({ title, body, Icon }, i) => (
                  <li
                    key={title}
                    className="animate-rise hover-lift relative rounded-2xl border border-border bg-card p-5 motion-safe:hover:-translate-y-0.5"
                    style={{ animationDelay: `${i * 90}ms` }}
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-accent"><Icon className="h-5 w-5" aria-hidden /></span>
                    <p className="mt-4 font-display text-lg font-semibold"><span className="mr-1 font-mono text-sm text-muted-foreground">{i + 1}.</span>{title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <Reveal>
            <section aria-labelledby="cats">
              <h2 id="cats" className="text-2xl font-semibold sm:text-3xl"><Accent text="Browse by category" /></h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {CATEGORIES.map(([v, l]) => (
                  <Link key={v} href={`/search?category=${v}`} className="rounded-full border border-border bg-surface/60 px-4 py-2 text-sm transition-colors hover:border-accent/50 hover:bg-muted">{l}</Link>
                ))}
              </div>
            </section>
          </Reveal>

          <Reveal>
            <section aria-labelledby="safe" className="grid gap-5 rounded-3xl border border-border bg-surface/60 p-6 shadow-card md:grid-cols-[auto_1fr] md:items-start sm:p-8">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent/15 text-accent"><ShieldCheck className="h-6 w-6" aria-hidden /></span>
              <div>
                <h2 id="safe" className="text-2xl font-semibold"><Accent text="Stay safe" /></h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm marker:text-accent">
                  <li>Meet in busy, public campus places such as the library entrance or main gate.</li>
                  <li>Ask for details only the owner would know before handing anything over.</li>
                  <li>Never share OTPs, passwords or full ID numbers in chat.</li>
                  <li>Report suspicious behaviour from inside any conversation. <Link className="font-medium text-accent underline underline-offset-4" href="/safety">Read all guidelines</Link></li>
                </ul>
              </div>
            </section>
          </Reveal>

          <Reveal>
            <section aria-labelledby="faq">
              <h2 id="faq" className="text-2xl font-semibold sm:text-3xl"><Accent text="Frequently asked questions" /></h2>
              <Faq items={FAQ} />
            </section>
          </Reveal>

          <Reveal>
            <section className="relative overflow-hidden rounded-3xl border border-border bg-surface p-8 text-center shadow-card sm:p-12">
              <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-[image:var(--gradient)]" />
              <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-52 w-[32rem] max-w-full -translate-x-1/2 rounded-full bg-accent/20 blur-3xl" />
              <p className="relative font-display text-2xl font-semibold sm:text-3xl"><Accent text="Found something? Lost something?" /></p>
              <p className="relative mx-auto mt-2 max-w-xl text-muted-foreground">Every report makes the campus a little easier to navigate — and one reunion closer.</p>
              <div className="relative mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/report/lost" className={buttonVariants()}>Report a lost item</Link>
                <Link href="/report/found" className={buttonVariants({ variant: "outline" })}>Report a found item</Link>
              </div>
            </section>
          </Reveal>
        </div>
      </main>
      <Footer />
    </>
  );
}
