import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const studentIds: string[] = Array.isArray(body.student_ids) ? body.student_ids : [];
    const targetClassId = String(body.target_class_id ?? "");
    const targetSectionId = String(body.target_section_id ?? "");
    const targetSessionId = String(body.target_session_id ?? "");

    if (studentIds.length === 0 || !targetClassId || !targetSectionId || !targetSessionId) {
      return NextResponse.json(
        { error: "Select students, target class, target section, and target session." },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const { data: sourceStudents, error: fetchErr } = await supabase
      .from("students")
      .select("*")
      .in("id", studentIds);

    if (fetchErr || !sourceStudents?.length) {
      return NextResponse.json({ error: "No matching students found." }, { status: 404 });
    }

    // If promoting into a different academic session, create promoted records in the new session and mark old ones 'promoted'
    const sameSession = sourceStudents[0].academic_session_id === targetSessionId;

    if (sameSession) {
      const { error: updErr } = await supabase
        .from("students")
        .update({ class_id: targetClassId, section_id: targetSectionId })
        .in("id", studentIds);
      if (updErr) return NextResponse.json({ error: updErr.message }, { status: 400 });
    } else {
      const newRecords = sourceStudents.map((s) => ({
        full_name: s.full_name,
        father_name: s.father_name,
        mother_name: s.mother_name,
        mobile_number: s.mobile_number,
        roll_number: s.roll_number,
        admission_number: `${s.admission_number}-${targetSessionId.slice(0, 4)}`,
        class_id: targetClassId,
        section_id: targetSectionId,
        academic_session_id: targetSessionId,
        date_of_birth: s.date_of_birth,
        address: s.address,
        photo_url: s.photo_url,
        status: "active",
      }));

      const { error: insErr } = await supabase.from("students").insert(newRecords);
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 400 });

      await supabase
        .from("students")
        .update({ status: "promoted" })
        .in("id", studentIds);
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "PROMOTE_STUDENTS",
      entity_type: "students",
      details: {
        count: studentIds.length,
        target_class_id: targetClassId,
        target_section_id: targetSectionId,
        target_session_id: targetSessionId,
      },
    });

    return NextResponse.json({ ok: true, count: studentIds.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Promotion failed." },
      { status: 500 }
    );
  }
}
