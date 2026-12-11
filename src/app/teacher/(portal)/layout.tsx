import React from "react";
import { TeacherShell } from "@/components/TeacherShell";
import { requireTeacherPage } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function TeacherPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireTeacherPage();

  return (
    <TeacherShell
      profile={ctx.profile}
      qualification={ctx.teacher?.qualification ?? null}
    >
      {children}
    </TeacherShell>
  );
}
