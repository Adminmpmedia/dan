import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const { data: teachers, error } = await supabase
    .from("teachers")
    .select(
      `
      *,
      profiles:profile_id (id, full_name, username, mobile_number, email, status, avatar_url, created_at),
      teacher_class_assignments (
        id, class_id, section_id, subject_id, academic_session_id, is_class_teacher,
        classes (id, name),
        sections (id, name),
        subjects (id, name)
      )
    `
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ teachers: teachers ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const fullName = String(body.full_name ?? "").trim();
    const mobileNumber = String(body.mobile_number ?? "").trim();
    const username = String(body.username ?? "").trim().toLowerCase();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const qualification = String(body.qualification ?? "").trim();
    const employeeCode = String(body.employee_code ?? "").trim() || null;
    const subjectsList: string[] = Array.isArray(body.subjects_list)
      ? body.subjects_list.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];
    const canEditAttendance = Boolean(body.can_edit_attendance);
    const assignments: {
      class_id: string;
      section_id: string;
      subject_id?: string | null;
      is_class_teacher?: boolean;
    }[] = Array.isArray(body.assignments) ? body.assignments : [];

    if (!fullName || !mobileNumber || !username || !password) {
      return NextResponse.json(
        { error: "Full name, mobile number, username, and password are required." },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        { error: "Username must be 3-30 characters (letters, numbers, ., _, -)." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Temporary password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: existingUsername } = await admin
      .from("profiles")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

    if (existingUsername) {
      return NextResponse.json({ error: "Username is already taken." }, { status: 409 });
    }

    const { data: existingMobile } = await admin
      .from("profiles")
      .select("id")
      .eq("mobile_number", mobileNumber)
      .maybeSingle();

    if (existingMobile) {
      return NextResponse.json(
        { error: "Mobile number is already registered." },
        { status: 409 }
      );
    }

    const authEmail =
      email || `${username}.${Date.now()}@teacher.davintercollege.local`;

    const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      app_metadata: { role: "teacher" },
      user_metadata: { full_name: fullName },
    });

    if (authErr || !createdAuth.user) {
      return NextResponse.json(
        { error: authErr?.message ?? "Failed to create teacher auth user." },
        { status: 400 }
      );
    }

    const userId = createdAuth.user.id;

    const { error: profileErr } = await admin.from("profiles").insert({
      id: userId,
      role: "teacher",
      full_name: fullName,
      username,
      mobile_number: mobileNumber,
      email: email || null,
      status: "active",
    });

    if (profileErr) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: profileErr.message }, { status: 400 });
    }

    const { data: teacherRow, error: teacherErr } = await admin
      .from("teachers")
      .insert({
        profile_id: userId,
        employee_code: employeeCode,
        qualification: qualification || null,
        subjects_list: subjectsList,
        is_active: true,
        can_edit_attendance: canEditAttendance,
        created_by: guard.ctx.userId,
      })
      .select("*")
      .single();

    if (teacherErr || !teacherRow) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json(
        { error: teacherErr?.message ?? "Failed to create teacher profile." },
        { status: 400 }
      );
    }

    if (assignments.length > 0) {
      const { data: currentSession } = await admin
        .from("academic_sessions")
        .select("id")
        .eq("is_current", true)
        .maybeSingle();

      if (currentSession) {
        const rows = assignments.map((a) => ({
          teacher_id: teacherRow.id,
          class_id: a.class_id,
          section_id: a.section_id,
          subject_id: a.subject_id || null,
          academic_session_id: currentSession.id,
          is_class_teacher: Boolean(a.is_class_teacher),
        }));
        await admin.from("teacher_class_assignments").insert(rows);
      }
    }

    await admin.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "CREATE_TEACHER",
      entity_type: "teachers",
      entity_id: teacherRow.id,
      details: { full_name: fullName, username },
    });

    return NextResponse.json({ ok: true, teacher: teacherRow }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create teacher." },
      { status: 500 }
    );
  }
}
