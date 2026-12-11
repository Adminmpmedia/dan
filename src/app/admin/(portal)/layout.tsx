import React from "react";
import { AdminShell } from "@/components/AdminShell";
import { requireAdminPage } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const [ctx, pendingRes] = await Promise.all([
    requireAdminPage(),
    supabase
      .from("teacher_signup_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING"),
  ]);

  return (
    <AdminShell
      profile={ctx.profile}
      designation={ctx.admin?.designation ?? "Super Admin"}
      pendingApprovals={pendingRes.count ?? 0}
    >
      {children}
    </AdminShell>
  );
}
