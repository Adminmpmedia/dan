import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();

  const [sessionsRes, classesRes, sectionsRes, subjectsRes, assignmentsRes, teachersRes] =
    await Promise.all([
      supabase.from("academic_sessions").select("*").order("start_date", { ascending: false }),
      supabase
        .from("classes")
        .select("*, academic_sessions(id, name)")
        .order("numeric_order", { ascending: true }),
      supabase
        .from("sections")
        .select("*, teachers(id, profiles(full_name))")
        .order("name", { ascending: true }),
      supabase.from("subjects").select("*, classes(id, name)").order("name", { ascending: true }),
      supabase
        .from("teacher_class_assignments")
        .select(
          "*, teachers(id, profiles(full_name)), classes(id, name), sections(id, name), subjects(id, name)"
        ),
      supabase
        .from("teachers")
        .select("id, is_active, profiles(full_name, username)")
        .eq("is_active", true),
    ]);

  return NextResponse.json({
    sessions: sessionsRes.data ?? [],
    classes: classesRes.data ?? [],
    sections: sectionsRes.data ?? [],
    subjects: subjectsRes.data ?? [],
    assignments: assignmentsRes.data ?? [],
    teachers: teachersRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const supabase = await createClient();
    const kind = body.kind as string;

    if (kind === "class") {
      let sessionId = body.academic_session_id as string | undefined;
      if (!sessionId) {
        const { data: curr } = await supabase
          .from("academic_sessions")
          .select("id")
          .eq("is_current", true)
          .single();
        sessionId = curr?.id;
      }
      const { data, error } = await supabase
        .from("classes")
        .insert({
          name: String(body.name ?? "").trim(),
          numeric_order: Number(body.numeric_order ?? 1),
          academic_session_id: sessionId,
          description: body.description ? String(body.description).trim() : null,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, data }, { status: 201 });
    }

    if (kind === "section") {
      const { data, error } = await supabase
        .from("sections")
        .insert({
          class_id: String(body.class_id ?? ""),
          name: String(body.name ?? "").trim().toUpperCase(),
          class_teacher_id: body.class_teacher_id || null,
          capacity: Number(body.capacity ?? 60),
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      if (body.class_teacher_id) {
        const { data: cls } = await supabase
          .from("classes")
          .select("academic_session_id")
          .eq("id", data.class_id)
          .single();
        if (cls) {
          await supabase.from("teacher_class_assignments").upsert(
            {
              teacher_id: body.class_teacher_id,
              class_id: data.class_id,
              section_id: data.id,
              academic_session_id: cls.academic_session_id,
              is_class_teacher: true,
            },
            { ignoreDuplicates: true }
          );
        }
      }
      return NextResponse.json({ ok: true, data }, { status: 201 });
    }

    if (kind === "subject") {
      const { data, error } = await supabase
        .from("subjects")
        .insert({
          name: String(body.name ?? "").trim(),
          code: body.code ? String(body.code).trim().toUpperCase() : null,
          class_id: body.class_id || null,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, data }, { status: 201 });
    }

    if (kind === "assignment") {
      const { data: curr } = await supabase
        .from("academic_sessions")
        .select("id")
        .eq("is_current", true)
        .single();
      const { data, error } = await supabase
        .from("teacher_class_assignments")
        .insert({
          teacher_id: String(body.teacher_id ?? ""),
          class_id: String(body.class_id ?? ""),
          section_id: String(body.section_id ?? ""),
          subject_id: body.subject_id || null,
          academic_session_id: curr?.id,
          is_class_teacher: Boolean(body.is_class_teacher),
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, data }, { status: 201 });
    }

    if (kind === "session") {
      if (body.is_current) {
        await supabase
          .from("academic_sessions")
          .update({ is_current: false })
          .eq("is_current", true);
      }
      const { data, error } = await supabase
        .from("academic_sessions")
        .insert({
          name: String(body.name ?? "").trim(),
          start_date: String(body.start_date ?? ""),
          end_date: String(body.end_date ?? ""),
          is_current: Boolean(body.is_current),
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, data }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Operation failed." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const body = await request.json();
  const supabase = await createClient();
  const kind = body.kind as string;

  if (kind === "section_teacher") {
    const { section_id, class_teacher_id } = body;
    const { error } = await supabase
      .from("sections")
      .update({ class_teacher_id: class_teacher_id || null })
      .eq("id", section_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    if (class_teacher_id) {
      const { data: sec } = await supabase
        .from("sections")
        .select("class_id, classes(academic_session_id)")
        .eq("id", section_id)
        .single();
      const cls = sec?.classes as unknown as { academic_session_id: string } | null;
      if (sec && cls) {
        await supabase.from("teacher_class_assignments").insert({
          teacher_id: class_teacher_id,
          class_id: sec.class_id,
          section_id,
          academic_session_id: cls.academic_session_id,
          is_class_teacher: true,
        });
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (kind === "set_current_session") {
    await supabase
      .from("academic_sessions")
      .update({ is_current: false })
      .eq("is_current", true);
    const { error } = await supabase
      .from("academic_sessions")
      .update({ is_current: true })
      .eq("id", body.session_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!kind || !id) {
    return NextResponse.json({ error: "kind and id required" }, { status: 400 });
  }

  const supabase = await createClient();
  const tableMap: Record<string, string> = {
    class: "classes",
    section: "sections",
    subject: "subjects",
    assignment: "teacher_class_assignments",
  };
  const table = tableMap[kind];
  if (!table) {
    return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
  }

  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
