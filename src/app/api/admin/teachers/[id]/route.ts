import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const supabase = await createClient();

  const [teacherRes, attendanceRes] = await Promise.all([
    supabase
      .from("teachers")
      .select(
        `
        *,
        profiles:profile_id (*),
        teacher_class_assignments (
          *,
          classes (id, name),
          sections (id, name),
          subjects (id, name)
        )
      `
      )
      .eq("id", id)
      .single(),
    supabase
      .from("teacher_attendance")
      .select("*")
      .eq("teacher_id", id)
      .order("attendance_date", { ascending: false })
      .limit(30),
  ]);

  if (teacherRes.error || !teacherRes.data) {
    return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
  }

  return NextResponse.json({
    teacher: teacherRes.data,
    attendance: attendanceRes.data ?? [],
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const admin = createAdminClient();

    const { data: existing, error: findErr } = await admin
      .from("teachers")
      .select("*, profiles:profile_id (*)")
      .eq("id", id)
      .single();

    if (findErr || !existing) {
      return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
    }

    const profileId = existing.profile_id;

    // Handle password reset
    if (body.action === "reset_password") {
      const newPassword = String(body.new_password ?? "");
      if (newPassword.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters." },
          { status: 400 }
        );
      }
      const { error: pwErr } = await admin.auth.admin.updateUserById(profileId, {
        password: newPassword,
      });
      if (pwErr) {
        return NextResponse.json({ error: pwErr.message }, { status: 400 });
      }
      await admin.from("audit_logs").insert({
        actor_profile_id: guard.ctx.userId,
        actor_role: "admin",
        action: "RESET_TEACHER_PASSWORD",
        entity_type: "teachers",
        entity_id: id,
        details: { username: existing.profiles?.username },
      });
      return NextResponse.json({ ok: true, message: "Password reset successfully." });
    }

    // Handle profile & teacher info updates
    const profilePatch: Record<string, unknown> = {};
    if (typeof body.full_name === "string" && body.full_name.trim()) {
      profilePatch.full_name = body.full_name.trim();
    }
    if (typeof body.username === "string" && body.username.trim()) {
      const uname = body.username.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(uname)) {
        return NextResponse.json({ error: "Invalid username format." }, { status: 400 });
      }
      const { data: dup } = await admin
        .from("profiles")
        .select("id")
        .ilike("username", uname)
        .neq("id", profileId)
        .maybeSingle();
      if (dup) {
        return NextResponse.json({ error: "Username already in use." }, { status: 409 });
      }
      profilePatch.username = uname;
    }
    if (typeof body.mobile_number === "string" && body.mobile_number.trim()) {
      const mob = body.mobile_number.trim();
      const { data: dup } = await admin
        .from("profiles")
        .select("id")
        .eq("mobile_number", mob)
        .neq("id", profileId)
        .maybeSingle();
      if (dup) {
        return NextResponse.json({ error: "Mobile number already in use." }, { status: 409 });
      }
      profilePatch.mobile_number = mob;
    }
    if (body.email !== undefined) {
      profilePatch.email = body.email ? String(body.email).trim().toLowerCase() : null;
    }

    const teacherPatch: Record<string, unknown> = {};
    if (typeof body.is_active === "boolean") {
      teacherPatch.is_active = body.is_active;
      profilePatch.status = body.is_active ? "active" : "inactive";
      await admin.auth.admin.updateUserById(profileId, {
        ban_duration: body.is_active ? "none" : "876000h",
      });
    }
    if (typeof body.can_edit_attendance === "boolean") {
      teacherPatch.can_edit_attendance = body.can_edit_attendance;
    }
    if (body.qualification !== undefined) {
      teacherPatch.qualification = body.qualification ? String(body.qualification).trim() : null;
    }
    if (body.employee_code !== undefined) {
      teacherPatch.employee_code = body.employee_code ? String(body.employee_code).trim() : null;
    }
    if (Array.isArray(body.subjects_list)) {
      teacherPatch.subjects_list = body.subjects_list
        .map((s: unknown) => String(s).trim())
        .filter(Boolean);
    }

    if (Object.keys(profilePatch).length > 0) {
      const { error: pErr } = await admin
        .from("profiles")
        .update(profilePatch)
        .eq("id", profileId);
      if (pErr) return NextResponse.json({ error: pErr.message }, { status: 400 });
    }

    if (Object.keys(teacherPatch).length > 0) {
      const { error: tErr } = await admin
        .from("teachers")
        .update(teacherPatch)
        .eq("id", id);
      if (tErr) return NextResponse.json({ error: tErr.message }, { status: 400 });
    }

    if (Array.isArray(body.assignments)) {
      const { data: currentSession } = await admin
        .from("academic_sessions")
        .select("id")
        .eq("is_current", true)
        .maybeSingle();

      if (currentSession) {
        await admin
          .from("teacher_class_assignments")
          .delete()
          .eq("teacher_id", id)
          .eq("academic_session_id", currentSession.id);

        if (body.assignments.length > 0) {
          const rows = body.assignments.map(
            (a: {
              class_id: string;
              section_id: string;
              subject_id?: string | null;
              is_class_teacher?: boolean;
            }) => ({
              teacher_id: id,
              class_id: a.class_id,
              section_id: a.section_id,
              subject_id: a.subject_id || null,
              academic_session_id: currentSession.id,
              is_class_teacher: Boolean(a.is_class_teacher),
            })
          );
          await admin.from("teacher_class_assignments").insert(rows);
        }
      }
    }

    await admin.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "UPDATE_TEACHER",
      entity_type: "teachers",
      entity_id: id,
      details: { updated_fields: Object.keys({ ...profilePatch, ...teacherPatch }) },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const { id } = await context.params;
    const admin = createAdminClient();

    const { data: teacher } = await admin
      .from("teachers")
      .select("id, profile_id, profiles:profile_id(full_name, username)")
      .eq("id", id)
      .single();

    if (!teacher) {
      return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
    }

    const { error: delErr } = await admin.auth.admin.deleteUser(teacher.profile_id);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    await admin.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "DELETE_TEACHER",
      entity_type: "teachers",
      entity_id: id,
      details: { teacher_profile: teacher.profiles },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed." },
      { status: 500 }
    );
  }
}
