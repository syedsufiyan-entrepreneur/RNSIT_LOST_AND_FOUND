"use client";

import { useEffect } from "react";
import Link from "next/link";
import { SiteHeader, Footer } from "@/components/site-header";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <SiteHeader />
      <main id="main" className="ambient mx-auto grid min-h-[70vh] max-w-lg place-items-center px-4 py-16 text-center">
        <div>
          <p className="eyebrow text-accent">Something went wrong</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Unexpected <span className="text-gradient">error</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The application hit an unexpected error. Please try again. If it keeps happening, contact support.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => reset()}>Try again</Button>
            <Link href="/" className="inline-flex h-10 items-center justify-center rounded-xl border border-input px-4 text-sm font-semibold transition-colors hover:border-accent/50 hover:bg-muted">
              Back home
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
