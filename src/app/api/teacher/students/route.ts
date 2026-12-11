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
  const search = searchParams.get("search")?.trim();

  const { data: assignments } = await supabase
    .from("teacher_class_assignments")
    .select("class_id, section_id, classes(id, name), sections(id, name)")
    .eq("teacher_id", teacher.id);

  const sectionIds = Array.from(new Set((assignments ?? []).map((a) => a.section_id)));
  if (sectionIds.length === 0) {
    return NextResponse.json({ students: [], assignedSections: [] });
  }

  let query = supabase
    .from("students")
    .select(
      "id, full_name, father_name, roll_number, admission_number, mobile_number, class_id, section_id, classes(id, name), sections(id, name)"
    )
    .in("section_id", sectionIds)
    .eq("status", "active")
    .order("roll_number", { ascending: true });

  if (classId) query = query.eq("class_id", classId);
  if (sectionId) query = query.eq("section_id", sectionId);
  if (search) {
    query = query.or(`full_name.ilike.%${search}%,roll_number.ilike.%${search}%`);
  }

  const { data: students, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    students: students ?? [],
    assignments: assignments ?? [],
  });
}
