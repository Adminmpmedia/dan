import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const { id } = await context.params;
  const supabase = await createClient();

  const [studentRes, historyRes] = await Promise.all([
    supabase
      .from("students")
      .select("*, classes(id, name), sections(id, name), academic_sessions(id, name)")
      .eq("id", id)
      .single(),
    supabase
      .from("attendance")
      .select("id, attendance_date, status, remarks, created_at")
      .eq("student_id", id)
      .order("attendance_date", { ascending: false })
      .limit(60),
  ]);

  if (studentRes.error || !studentRes.data) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  return NextResponse.json({
    student: studentRes.data,
    attendanceHistory: historyRes.data ?? [],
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
    const supabase = await createClient();

    const patch: Record<string, unknown> = {};
    const fields = [
      "full_name",
      "father_name",
      "mother_name",
      "mobile_number",
      "roll_number",
      "admission_number",
      "class_id",
      "section_id",
      "date_of_birth",
      "address",
      "photo_url",
      "status",
    ];
    for (const f of fields) {
      if (body[f] !== undefined) {
        patch[f] = body[f] === "" ? null : body[f];
      }
    }

    const { data, error } = await supabase
      .from("students")
      .update(patch)
      .eq("id", id)
      .select("*, classes(id, name), sections(id, name)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "UPDATE_STUDENT",
      entity_type: "students",
      entity_id: id,
      details: { updated_fields: Object.keys(patch) },
    });

    return NextResponse.json({ ok: true, student: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update student." },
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

  const { id } = await context.params;
  const supabase = await createClient();

  const { error } = await supabase.from("students").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await supabase.from("audit_logs").insert({
    actor_profile_id: guard.ctx.userId,
    actor_role: "admin",
    action: "DELETE_STUDENT",
    entity_type: "students",
    entity_id: id,
  });

  return NextResponse.json({ ok: true });
}
