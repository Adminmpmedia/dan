import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const decision = body.decision === "APPROVE" ? "APPROVE" : "REJECT";
    const rejectionReason = String(body.rejection_reason ?? "").trim() || null;

    const admin = createAdminClient();

    const { data: reqRow, error: reqErr } = await admin
      .from("teacher_signup_requests")
      .select("*")
      .eq("id", id)
      .single();

    if (reqErr || !reqRow) {
      return NextResponse.json({ error: "Signup request not found." }, { status: 404 });
    }

    if (decision === "APPROVE") {
      await admin
        .from("profiles")
        .update({ status: "active" })
        .eq("id", reqRow.profile_id);

      await admin
        .from("teachers")
        .update({ is_active: true })
        .eq("profile_id", reqRow.profile_id);

      await admin
        .from("teacher_signup_requests")
        .update({
          status: "APPROVED",
          reviewed_by: guard.ctx.admin?.id ?? null,
          reviewed_at: new Date().toISOString(),
          rejection_reason: null,
        })
        .eq("id", id);

      await admin.from("notifications").insert({
        recipient_profile_id: reqRow.profile_id,
        recipient_role: "teacher",
        title: "Account Approved",
        message: "Welcome to D.A.V Inter College! Your teacher account has been approved by Admin.",
        type: "approval",
      });

      await admin.from("audit_logs").insert({
        actor_profile_id: guard.ctx.userId,
        actor_role: "admin",
        action: "APPROVE_TEACHER_SIGNUP",
        entity_type: "teacher_signup_requests",
        entity_id: id,
        details: { username: reqRow.username, full_name: reqRow.full_name },
      });

      return NextResponse.json({ ok: true, status: "APPROVED" });
    }

    // REJECT
    await admin
      .from("profiles")
      .update({ status: "rejected" })
      .eq("id", reqRow.profile_id);

    await admin
      .from("teachers")
      .update({ is_active: false })
      .eq("profile_id", reqRow.profile_id);

    await admin
      .from("teacher_signup_requests")
      .update({
        status: "REJECTED",
        rejection_reason: rejectionReason,
        reviewed_by: guard.ctx.admin?.id ?? null,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id);

    await admin.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "REJECT_TEACHER_SIGNUP",
      entity_type: "teacher_signup_requests",
      entity_id: id,
      details: { username: reqRow.username, reason: rejectionReason },
    });

    return NextResponse.json({ ok: true, status: "REJECTED" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to review request." },
      { status: 500 }
    );
  }
}
