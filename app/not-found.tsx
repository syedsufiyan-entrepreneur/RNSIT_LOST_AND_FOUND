import Link from "next/link";
import { SiteHeader, Footer } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="ambient mx-auto grid min-h-[70vh] max-w-lg place-items-center px-4 py-16 text-center">
        <div>
          <p className="eyebrow text-accent">404</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Page not <span className="text-gradient">found</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The page you are looking for does not exist or may have been moved.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/" className={buttonVariants()}>Back home</Link>
            <Link href="/search" className={buttonVariants({ variant: "outline" })}>Search items</Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
