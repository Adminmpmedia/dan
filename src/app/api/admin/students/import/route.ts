import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const defaultClassId = String(body.class_id ?? "");
    const defaultSectionId = String(body.section_id ?? "");

    if (rows.length === 0) {
      return NextResponse.json({ error: "No student rows provided." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: session } = await supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .single();

    if (!session) {
      return NextResponse.json({ error: "No active academic session." }, { status: 400 });
    }

    const { data: classes } = await supabase
      .from("classes")
      .select("id, name")
      .eq("academic_session_id", session.id);

    const { data: sections } = await supabase.from("sections").select("id, class_id, name");

    const classMap = new Map(
      (classes ?? []).map((c) => [c.name.trim().toLowerCase(), c.id])
    );

    const prepared: Record<string, unknown>[] = [];
    const errors: string[] = [];

    rows.forEach((r: Record<string, string>, idx: number) => {
      const fullName = (r.full_name || r.name || r.student_name || "").trim();
      const fatherName = (r.father_name || r.fathers_name || "").trim();
      const motherName = (r.mother_name || r.mothers_name || "").trim();
      const mobile = (r.mobile_number || r.mobile || r.phone || "").trim();
      const roll = (r.roll_number || r.roll_no || r.roll || "").trim();
      const adm = (r.admission_number || r.admission_no || "").trim();
      const clsName = (r.class || r.class_name || "").trim().toLowerCase();
      const secName = (r.section || r.section_name || "").trim().toLowerCase();

      const resolvedClassId = (clsName && classMap.get(clsName)) || defaultClassId;
      const resolvedSection = (sections ?? []).find(
        (s) =>
          s.class_id === resolvedClassId &&
          (secName ? s.name.trim().toLowerCase() === secName : s.id === defaultSectionId)
      );

      if (
        !fullName ||
        !fatherName ||
        !motherName ||
        !mobile ||
        !roll ||
        !adm ||
        !resolvedClassId ||
        !resolvedSection
      ) {
        errors.push(`Row ${idx + 1}: Missing required fields or unmatched class/section.`);
        return;
      }

      prepared.push({
        full_name: fullName,
        father_name: fatherName,
        mother_name: motherName,
        mobile_number: mobile,
        roll_number: roll,
        admission_number: adm,
        class_id: resolvedClassId,
        section_id: resolvedSection.id,
        academic_session_id: session.id,
        date_of_birth: r.date_of_birth || r.dob || null,
        address: r.address || null,
        status: "active",
      });
    });

    if (prepared.length === 0) {
      return NextResponse.json(
        { error: errors[0] || "No valid rows found.", errors },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("students")
      .insert(prepared)
      .select("id");

    if (error) {
      return NextResponse.json({ error: error.message, errors }, { status: 400 });
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "IMPORT_STUDENTS",
      entity_type: "students",
      details: { imported_count: data?.length ?? 0, skipped: errors.length },
    });

    return NextResponse.json({
      ok: true,
      imported: data?.length ?? 0,
      skipped: errors.length,
      errors,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Import failed." },
      { status: 500 }
    );
  }
}
