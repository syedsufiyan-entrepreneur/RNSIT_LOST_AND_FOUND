import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppNav } from "@/components/app-nav";
import { PageTransition } from "@/components/motion";
import { Toaster } from "@/components/toast";
import { Logo } from "@/components/logo";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const unread = await prisma.notification.count({ where: { user_id: user.id, read_at: null } });

  // Only pass plain serializable fields to the client component
  const serializableUser = {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    user_code: user.user_code,
    department: user.department,
    phone: user.phone,
    status: user.status,
    role: user.role,
    mfa_enabled: user.mfa_enabled,
    unread,
  };

  return (
    <AppShell user={serializableUser}>{children}</AppShell>
  );
}