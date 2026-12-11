import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const guard = await requireTeacherApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const teacher = guard.ctx.teacher!;
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("class_id");
  const sectionId = searchParams.get("section_id");
  const date = searchParams.get("date") || new Date().toISOString().slice(0, 10);

  const [assignmentsRes, settingsRes, sessionRes] = await Promise.all([
    supabase
      .from("teacher_class_assignments")
      .select("class_id, section_id, classes(id, name), sections(id, name)")
      .eq("teacher_id", teacher.id),
    supabase
      .from("school_settings")
      .select("allow_teacher_attendance_edit")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("academic_sessions")
      .select("id, name")
      .eq("is_current", true)
      .maybeSingle(),
  ]);

  const canEdit = Boolean(
    teacher.can_edit_attendance || settingsRes.data?.allow_teacher_attendance_edit
  );

  const assignments = assignmentsRes.data ?? [];
  const sectionMap = new Map<
    string,
    { class_id: string; section_id: string; class_name: string; section_name: string }
  >();
  for (const a of assignments) {
    const cls = a.classes as unknown as { id: string; name: string } | null;
    const sec = a.sections as unknown as { id: string; name: string } | null;
    sectionMap.set(`${a.class_id}::${a.section_id}`, {
      class_id: a.class_id,
      section_id: a.section_id,
      class_name: cls?.name ?? "-",
      section_name: sec?.name ?? "-",
    });
  }

  const assignedSections = Array.from(sectionMap.values());

  if (!classId || !sectionId) {
    return NextResponse.json({
      assignedSections,
      canEdit,
      currentSession: sessionRes.data,
      students: [],
      alreadySubmitted: false,
    });
  }

  // Verify teacher is assigned to this class+section
  if (!sectionMap.has(`${classId}::${sectionId}`)) {
    return NextResponse.json(
      { error: "You are not assigned to this class and section." },
      { status: 403 }
    );
  }

  const sessionId = sessionRes.data?.id;

  const [studentsRes, attRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, full_name, roll_number, admission_number, father_name")
      .eq("class_id", classId)
      .eq("section_id", sectionId)
      .eq("status", "active")
      .order("roll_number", { ascending: true }),
    supabase
      .from("attendance")
      .select("id, student_id, status, marked_by, created_at, updated_at")
      .eq("class_id", classId)
      .eq("section_id", sectionId)
      .eq("attendance_date", date)
      .eq("academic_session_id", sessionId ?? ""),
  ]);

  const existingRecords = attRes.data ?? [];
  const attByStudent = new Map(existingRecords.map((r) => [r.student_id, r]));

  const rows = (studentsRes.data ?? []).map((st) => ({
    student_id: st.id,
    roll_number: st.roll_number,
    full_name: st.full_name,
    admission_number: st.admission_number,
    father_name: st.father_name,
    status: (attByStudent.get(st.id)?.status ?? "PRESENT") as "PRESENT" | "ABSENT",
    record_id: attByStudent.get(st.id)?.id ?? null,
  }));

  return NextResponse.json({
    assignedSections,
    canEdit,
    currentSession: sessionRes.data,
    date,
    alreadySubmitted: existingRecords.length > 0,
    submittedAt: existingRecords[0]?.created_at ?? null,
    rows,
  });
}

export async function POST(request: Request) {
  const guard = await requireTeacherApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const classId = String(body.class_id ?? "");
    const sectionId = String(body.section_id ?? "");
    const date = String(body.date ?? "");
    const records: { student_id: string; status: "PRESENT" | "ABSENT" }[] = Array.isArray(
      body.records
    )
      ? body.records
      : [];

    if (!classId || !sectionId || !date || records.length === 0) {
      return NextResponse.json(
        { error: "Class, section, date, and attendance records are required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const teacher = guard.ctx.teacher!;

    // Verify assignment
    const { data: assigned } = await supabase
      .from("teacher_class_assignments")
      .select("id")
      .eq("teacher_id", teacher.id)
      .eq("class_id", classId)
      .eq("section_id", sectionId)
      .limit(1)
      .maybeSingle();

    if (!assigned) {
      return NextResponse.json(
        { error: "You are not assigned to this class and section." },
        { status: 403 }
      );
    }

    const { data: session } = await supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .single();

    if (!session) {
      return NextResponse.json({ error: "No active academic session." }, { status: 400 });
    }

    // Prevent duplicate submission for same class/section/date/session
    const { data: existing } = await supabase
      .from("attendance")
      .select("id")
      .eq("class_id", classId)
      .eq("section_id", sectionId)
      .eq("attendance_date", date)
      .eq("academic_session_id", session.id)
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json(
        {
          error: "Attendance Already Submitted",
          code: "ALREADY_SUBMITTED",
        },
        { status: 409 }
      );
    }

    const payload = records.map((r) => ({
      student_id: r.student_id,
      class_id: classId,
      section_id: sectionId,
      academic_session_id: session.id,
      attendance_date: date,
      status: r.status === "ABSENT" ? "ABSENT" : "PRESENT",
      marked_by: guard.ctx.userId,
    }));

    const { error } = await supabase.from("attendance").insert(payload);

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Attendance Already Submitted", code: "ALREADY_SUBMITTED" },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "teacher",
      action: "SUBMIT_ATTENDANCE",
      entity_type: "attendance",
      details: {
        class_id: classId,
        section_id: sectionId,
        date,
        total: payload.length,
        present: payload.filter((p) => p.status === "PRESENT").length,
      },
    });

    return NextResponse.json({ ok: true, count: payload.length }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save attendance." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = await requireTeacherApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const classId = String(body.class_id ?? "");
    const sectionId = String(body.section_id ?? "");
    const date = String(body.date ?? "");
    const records: { student_id: string; status: "PRESENT" | "ABSENT" }[] = Array.isArray(
      body.records
    )
      ? body.records
      : [];

    const supabase = await createClient();
    const teacher = guard.ctx.teacher!;

    const { data: settings } = await supabase
      .from("school_settings")
      .select("allow_teacher_attendance_edit")
      .limit(1)
      .maybeSingle();

    const canEdit = Boolean(
      teacher.can_edit_attendance || settings?.allow_teacher_attendance_edit
    );

    if (!canEdit) {
      return NextResponse.json(
        {
          error:
            "Editing submitted attendance is disabled. Contact Admin for edit permission.",
        },
        { status: 403 }
      );
    }

    const { data: session } = await supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .single();

    if (!session) {
      return NextResponse.json({ error: "No active academic session." }, { status: 400 });
    }

    for (const r of records) {
      const { error } = await supabase
        .from("attendance")
        .update({
          status: r.status === "ABSENT" ? "ABSENT" : "PRESENT",
          updated_by: guard.ctx.userId,
        })
        .eq("student_id", r.student_id)
        .eq("class_id", classId)
        .eq("section_id", sectionId)
        .eq("attendance_date", date)
        .eq("academic_session_id", session.id);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "teacher",
      action: "EDIT_ATTENDANCE",
      entity_type: "attendance",
      details: { class_id: classId, section_id: sectionId, date, count: records.length },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update attendance." },
      { status: 500 }
    );
  }
}
