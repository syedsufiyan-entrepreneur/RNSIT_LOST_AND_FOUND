import { SiteHeader, Footer } from "@/components/site-header";
import { getPublicUser } from "@/lib/auth";

export default async function Privacy() {
  const user = await getPublicUser();
  return (<><SiteHeader user={user} /><main id="main" className="ambient mx-auto max-w-2xl space-y-5 px-4 py-12">
    <p className="eyebrow text-accent">Your data</p>
    <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Privacy</h1>
    <div className="space-y-4 rounded-2xl border border-border bg-card p-6 text-sm leading-relaxed text-muted-foreground shadow-card sm:p-8">
      <p>This service is for the RNSIT community. We store your name, verified college email, optional department and phone, the reports you submit, your messages and your notifications.</p>
      <p>Your email and phone are never shown to other users. Ownership-verification notes and handover locations you add to a report are private to you and administrators.</p>
      <p>Administrators can see reports, moderation reports and account status to keep the service safe; their actions are logged. Review this text with your institution&apos;s data-protection officer and update the retention period you choose before launch.</p>
      <p>If AI photo auto-fill is enabled, a photo you choose is sent once to the configured AI provider to suggest item details. That step does not save the photo, and personal details such as ID numbers, names and faces are not copied into the form. The photo is stored only when you submit the report.</p>
    </div></main><Footer /></>);
}
