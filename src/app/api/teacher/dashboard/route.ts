import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const guard = await requireTeacherApi();
  if (guard.errorResponse) return guard.errorResponse;

  const teacher = guard.ctx.teacher!;
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: currentSession } = await supabase
    .from("academic_sessions")
    .select("id, name")
    .eq("is_current", true)
    .maybeSingle();

  const { data: assignments } = await supabase
    .from("teacher_class_assignments")
    .select(
      `
      id, class_id, section_id, subject_id, is_class_teacher,
      classes (id, name, numeric_order),
      sections (id, name),
      subjects (id, name)
    `
    )
    .eq("teacher_id", teacher.id);

  // Unique class+section pairs assigned to this teacher
  const pairMap = new Map<
    string,
    {
      class_id: string;
      section_id: string;
      class_name: string;
      section_name: string;
      subjects: string[];
      is_class_teacher: boolean;
    }
  >();

  for (const a of assignments ?? []) {
    const key = `${a.class_id}::${a.section_id}`;
    const cls = a.classes as unknown as { id: string; name: string } | null;
    const sec = a.sections as unknown as { id: string; name: string } | null;
    const sub = a.subjects as unknown as { id: string; name: string } | null;
    const cur = pairMap.get(key) ?? {
      class_id: a.class_id,
      section_id: a.section_id,
      class_name: cls?.name ?? "-",
      section_name: sec?.name ?? "-",
      subjects: [] as string[],
      is_class_teacher: a.is_class_teacher,
    };
    if (sub?.name && !cur.subjects.includes(sub.name)) cur.subjects.push(sub.name);
    if (a.is_class_teacher) cur.is_class_teacher = true;
    pairMap.set(key, cur);
  }

  const assignedSections = Array.from(pairMap.values());
  const sectionIds = assignedSections.map((s) => s.section_id);

  let totalStudents = 0;
  let todayPresent = 0;
  let todayAbsent = 0;

  if (sectionIds.length > 0) {
    const [studentsRes, todayAttRes] = await Promise.all([
      supabase
        .from("students")
        .select("id, section_id")
        .in("section_id", sectionIds)
        .eq("status", "active"),
      supabase
        .from("attendance")
        .select("id, status, section_id")
        .in("section_id", sectionIds)
        .eq("attendance_date", today),
    ]);

    totalStudents = studentsRes.data?.length ?? 0;
    const todayAtt = todayAttRes.data ?? [];
    todayPresent = todayAtt.filter((a) => a.status === "PRESENT").length;
    todayAbsent = todayAtt.filter((a) => a.status === "ABSENT").length;

    for (const sec of assignedSections) {
      const secCount = (studentsRes.data ?? []).filter(
        (st) => st.section_id === sec.section_id
      ).length;
      const secToday = todayAtt.filter((a) => a.section_id === sec.section_id);
      Object.assign(sec, {
        student_count: secCount,
        marked_today: secToday.length > 0,
        present_today: secToday.filter((a) => a.status === "PRESENT").length,
        absent_today: secToday.filter((a) => a.status === "ABSENT").length,
      });
    }
  }

  const markedTotal = todayPresent + todayAbsent;
  const attendancePercentage =
    markedTotal > 0 ? Math.round((todayPresent / markedTotal) * 1000) / 10 : 0;

  // Recent attendance history grouped by date + class + section
  let recentHistory: {
    date: string;
    class_id: string;
    section_id: string;
    class_name: string;
    section_name: string;
    present: number;
    absent: number;
    total: number;
  }[] = [];

  if (sectionIds.length > 0) {
    const { data: histRows } = await supabase
      .from("attendance")
      .select(
        "attendance_date, class_id, section_id, status, classes(name), sections(name)"
      )
      .in("section_id", sectionIds)
      .order("attendance_date", { ascending: false })
      .limit(400);

    const histMap = new Map<
      string,
      {
        date: string;
        class_id: string;
        section_id: string;
        class_name: string;
        section_name: string;
        present: number;
        absent: number;
        total: number;
      }
    >();

    for (const r of histRows ?? []) {
      const k = `${r.attendance_date}::${r.class_id}::${r.section_id}`;
      const cls = r.classes as unknown as { name: string } | null;
      const sec = r.sections as unknown as { name: string } | null;
      const cur = histMap.get(k) ?? {
        date: r.attendance_date,
        class_id: r.class_id,
        section_id: r.section_id,
        class_name: cls?.name ?? "-",
        section_name: sec?.name ?? "-",
        present: 0,
        absent: 0,
        total: 0,
      };
      cur.total += 1;
      if (r.status === "PRESENT") cur.present += 1;
      else cur.absent += 1;
      histMap.set(k, cur);
    }

    recentHistory = Array.from(histMap.values()).slice(0, 12);
  }

  return NextResponse.json({
    profile: guard.ctx.profile,
    teacher,
    currentSession,
    assignedSections,
    kpis: {
      assignedClassesCount: assignedSections.length,
      totalStudents,
      todayPresent,
      todayAbsent,
      attendancePercentage,
    },
    recentHistory,
  });
}
