import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/server/auth/admin";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminShell
      adminName={admin.name}
      adminEmail={admin.email}
      mustChangePassword={admin.mustChangePassword}
    >
      {children}
    </AdminShell>
  );
}
