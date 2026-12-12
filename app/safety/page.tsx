import { SiteHeader, Footer } from "@/components/site-header";
import { getPublicUser } from "@/lib/auth";

export default async function Safety() {
  const user = await getPublicUser();
  return (<><SiteHeader user={user} /><main id="main" className="ambient mx-auto max-w-2xl space-y-5 px-4 py-12">
    <p className="eyebrow text-accent">Campus safety</p>
    <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Safety <span className="text-gradient">guidelines</span></h1>
    <ul className="list-disc space-y-2.5 rounded-2xl border border-border bg-card p-6 pl-9 text-sm marker:text-accent shadow-card sm:p-8 sm:pl-10">
      <li>Meet in public, busy places on campus and during daytime where possible.</li>
      <li>Ask for details only the true owner would know. A photo or a general description is not enough.</li>
      <li>Hand valuables, ID cards and documents to the campus office if you are unsure.</li>
      <li>Never share passwords, OTPs, bank details or full ID numbers.</li>
      <li>Use the report and block buttons for anyone who makes you uncomfortable.</li>
    </ul></main><Footer /></>);
}
