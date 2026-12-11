import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("class_id");
  const sectionId = searchParams.get("section_id");
  const sessionId = searchParams.get("session_id");
  const search = searchParams.get("search")?.trim();

  let targetSessionId = sessionId;
  if (!targetSessionId) {
    const { data: curr } = await supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .maybeSingle();
    targetSessionId = curr?.id ?? null;
  }

  let query = supabase
    .from("students")
    .select(
      `
      *,
      classes (id, name, numeric_order),
      sections (id, name),
      academic_sessions (id, name)
    `
    )
    .order("roll_number", { ascending: true });

  if (targetSessionId) query = query.eq("academic_session_id", targetSessionId);
  if (classId) query = query.eq("class_id", classId);
  if (sectionId) query = query.eq("section_id", sectionId);
  if (search) {
    query = query.or(
      `full_name.ilike.%${search}%,roll_number.ilike.%${search}%,admission_number.ilike.%${search}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ students: data ?? [] });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const supabase = await createClient();

    let sessionId = body.academic_session_id as string | undefined;
    if (!sessionId) {
      const { data: curr } = await supabase
        .from("academic_sessions")
        .select("id")
        .eq("is_current", true)
        .single();
      sessionId = curr?.id;
    }

    if (!sessionId) {
      return NextResponse.json(
        { error: "No active academic session found." },
        { status: 400 }
      );
    }

    const payload = {
      full_name: String(body.full_name ?? "").trim(),
      father_name: String(body.father_name ?? "").trim(),
      mother_name: String(body.mother_name ?? "").trim(),
      mobile_number: String(body.mobile_number ?? "").trim(),
      roll_number: String(body.roll_number ?? "").trim(),
      admission_number: String(body.admission_number ?? "").trim(),
      class_id: String(body.class_id ?? ""),
      section_id: String(body.section_id ?? ""),
      academic_session_id: sessionId,
      date_of_birth: body.date_of_birth ? String(body.date_of_birth) : null,
      address: body.address ? String(body.address).trim() : null,
      photo_url: body.photo_url ? String(body.photo_url).trim() : null,
      status: "active" as const,
    };

    if (
      !payload.full_name ||
      !payload.father_name ||
      !payload.mother_name ||
      !payload.mobile_number ||
      !payload.roll_number ||
      !payload.admission_number ||
      !payload.class_id ||
      !payload.section_id
    ) {
      return NextResponse.json(
        { error: "All required student fields must be filled." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("students")
      .insert(payload)
      .select("*, classes(id, name), sections(id, name)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await supabase.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "admin",
      action: "CREATE_STUDENT",
      entity_type: "students",
      entity_id: data.id,
      details: { full_name: payload.full_name, roll_number: payload.roll_number },
    });

    return NextResponse.json({ ok: true, student: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create student." },
      { status: 500 }
    );
  }
}
