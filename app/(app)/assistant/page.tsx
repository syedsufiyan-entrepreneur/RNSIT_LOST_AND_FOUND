import { requireUser } from "@/lib/auth";
import { FindItAssistant } from "@/components/findit-assistant";

export default async function AssistantPage() {
  await requireUser();
  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow text-accent">Guided filing</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">FindIt <span className="text-gradient">Assistant</span></h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Chat to file a lost or found report. Only verified students and staff can use it, and details of found
          items are never shown to other users.
        </p>
      </div>
      <FindItAssistant />
    </div>
  );
}
