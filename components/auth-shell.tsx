import { SiteHeader, Footer } from "@/components/site-header";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageTransition } from "@/components/motion";
import { getPublicUser } from "@/lib/auth";

export async function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const user = await getPublicUser();
  const words = title.trim().split(/\s+/);
  const last = words.pop();
  return (
    <>
      <SiteHeader user={user} />
      <main id="main" className="ambient mx-auto grid min-h-[72vh] max-w-md place-items-center px-4 py-10 sm:py-14">
        <div className="w-full"><PageTransition>
          <Card className="w-full rounded-2xl border-border bg-surface/80 shadow-lift backdrop-blur-xl">
            <CardHeader className="px-5 py-6 sm:px-7">
              <p className="eyebrow text-accent">RNSIT Lost &amp; Found</p>
              <h1 className="font-display text-2xl font-semibold tracking-tight">
                {words.join(" ")} <span className="text-gradient">{last}</span>
              </h1>
              {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
            </CardHeader>
            <CardContent className="px-5 pb-6 pt-2 sm:px-7">{children}</CardContent>
          </Card>
        </PageTransition></div>
      </main>
      <Footer />
    </>
  );
}
