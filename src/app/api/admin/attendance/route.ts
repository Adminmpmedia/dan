import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "students";
  const date = searchParams.get("date") || new Date().toISOString().slice(0, 10);
  const classId = searchParams.get("class_id");
  const sectionId = searchParams.get("section_id");

  if (mode === "teachers") {
    const { data: teachers } = await supabase
      .from("teachers")
      .select("id, employee_code, is_active, profiles(full_name, username, mobile_number)")
      .eq("is_active", true);

    const { data: records } = await supabase
      .from("teacher_attendance")
      .select("*")
      .eq("attendance_date", date);

    const recMap = new Map((records ?? []).map((r) => [r.teacher_id, r]));
    const rows = (teachers ?? []).map((t) => ({
      teacher: t,
      attendance: recMap.get(t.id) ?? null,
    }));

    return NextResponse.json({ date, rows });
  }

  let stuQuery = supabase
    .from("students")
    .select("id, full_name, roll_number, admission_number, class_id, section_id, classes(name), sections(name)")
    .eq("status", "active")
    .order("roll_number", { ascending: true });

  if (classId) stuQuery = stuQuery.eq("class_id", classId);
  if (sectionId) stuQuery = stuQuery.eq("section_id", sectionId);

  let attQuery = supabase
    .from("attendance")
    .select("*")
    .eq("attendance_date", date);

  if (classId) attQuery = attQuery.eq("class_id", classId);
  if (sectionId) attQuery = attQuery.eq("section_id", sectionId);

  const [studentsRes, attRes] = await Promise.all([stuQuery, attQuery]);
  const attMap = new Map((attRes.data ?? []).map((a) => [a.student_id, a]));

  const rows = (studentsRes.data ?? []).map((s) => ({
    student: s,
    attendance: attMap.get(s.id) ?? null,
  }));

  return NextResponse.json({ date, rows });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const supabase = await createClient();

    const { data: session } = await supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .single();

    if (!session) {
      return NextResponse.json({ error: "No current academic session." }, { status: 400 });
    }

    if (body.mode === "teachers") {
      const date = String(body.date ?? "");
      const records = Array.isArray(body.records) ? body.records : [];
      const payload = records.map(
        (r: { teacher_id: string; status: string; check_in_time?: string; remarks?: string }) => ({
          teacher_id: r.teacher_id,
          academic_session_id: session.id,
          attendance_date: date,
          status: r.status,
          check_in_time: r.check_in_time || null,
          marked_by: guard.ctx.userId,
          remarks: r.remarks || null,
        })
      );

      const { error } = await supabase
        .from("teacher_attendance")
        .upsert(payload, { onConflict: "teacher_id,attendance_date,academic_session_id" });

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await supabase.from("audit_logs").insert({
        actor_profile_id: guard.ctx.userId,
        actor_role: "admin",
        action: "SAVE_TEACHER_ATTENDANCE",
        entity_type: "teacher_attendance",
        details: { date, count: payload.length },
      });

      return NextResponse.json({ ok: true });
    }

    // Admin save/correct student attendance
    const date = String(body.date ?? "");
    const records = Array.isArray(body.records) ? body.records : [];
    const payload = records.map(
      (r: {
        student_id: string;
        class_id: string;
        section_id: string;
        status: "PRESENT" | "ABSENT";
        remarks?: string;
      }) => ({
        student_id: r.student_id,
        class_id: r.class_id,
        section_id: r.section_id,
        academic_session_id: session.id,
        attendance_date: date,
        status: r.status,
        marked_by: guard.ctx.userId,
        updated_by: guard.ctx.userId,
        remarks: r.remarks || null,
      })
    );

    const { error } = await supabase
      .from("attendance")
      .upsert(payload, { onConflict: "student_id,attendance_date,academic_session_id" });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await supabase.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "ADMIN_UPDATE_STUDENT_ATTENDANCE",
      entity_type: "attendance",
      details: { date, count: payload.length },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save attendance." },
      { status: 500 }
    );
  }
}
