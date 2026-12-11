import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") || "daily"; // daily | weekly | monthly
  const dateParam = searchParams.get("date") || new Date().toISOString().slice(0, 10);
  const startDateParam = searchParams.get("start_date");
  const endDateParam = searchParams.get("end_date");
  const classId = searchParams.get("class_id");

  let startDate = startDateParam || dateParam;
  const endDate = endDateParam || dateParam;

  if (!startDateParam && !endDateParam) {
    const base = new Date(dateParam + "T00:00:00");
    if (period === "weekly") {
      const s = new Date(base);
      s.setDate(base.getDate() - 6);
      startDate = s.toISOString().slice(0, 10);
    } else if (period === "monthly") {
      startDate = `${dateParam.slice(0, 7)}-01`;
    }
  }

  let attQuery = supabase
    .from("attendance")
    .select(
      `
      id, student_id, class_id, section_id, attendance_date, status,
      students (id, full_name, roll_number, admission_number),
      classes (id, name),
      sections (id, name)
    `
    )
    .gte("attendance_date", startDate)
    .lte("attendance_date", endDate)
    .order("attendance_date", { ascending: false });

  if (classId) attQuery = attQuery.eq("class_id", classId);

  const [attRes, teacherAttRes, classesRes] = await Promise.all([
    attQuery,
    supabase
      .from("teacher_attendance")
      .select("id, teacher_id, attendance_date, status, check_in_time, teachers(id, employee_code, profiles(full_name, username))")
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate),
    supabase.from("classes").select("id, name").order("numeric_order", { ascending: true }),
  ]);

  const records = attRes.data ?? [];

  // Overall stats
  const totalMarked = records.length;
  const totalPresent = records.filter((r) => r.status === "PRESENT").length;
  const totalAbsent = records.filter((r) => r.status === "ABSENT").length;
  const overallPct =
    totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 1000) / 10 : 0;

  // Class-wise breakdown
  const classMap = new Map<
    string,
    { class_id: string; class_name: string; present: number; absent: number; total: number }
  >();
  for (const r of records) {
    const cls = r.classes as unknown as { id: string; name: string } | null;
    const key = r.class_id;
    const cur = classMap.get(key) ?? {
      class_id: key,
      class_name: cls?.name ?? "Unknown",
      present: 0,
      absent: 0,
      total: 0,
    };
    cur.total += 1;
    if (r.status === "PRESENT") cur.present += 1;
    else cur.absent += 1;
    classMap.set(key, cur);
  }
  const classWise = Array.from(classMap.values()).map((c) => ({
    ...c,
    percentage: c.total > 0 ? Math.round((c.present / c.total) * 1000) / 10 : 0,
  }));

  // Student-wise breakdown
  const studentMap = new Map<
    string,
    {
      student_id: string;
      full_name: string;
      roll_number: string;
      admission_number: string;
      class_name: string;
      section_name: string;
      present: number;
      absent: number;
      total: number;
    }
  >();
  for (const r of records) {
    const stu = r.students as unknown as {
      id: string;
      full_name: string;
      roll_number: string;
      admission_number: string;
    } | null;
    const cls = r.classes as unknown as { name: string } | null;
    const sec = r.sections as unknown as { name: string } | null;
    const cur = studentMap.get(r.student_id) ?? {
      student_id: r.student_id,
      full_name: stu?.full_name ?? "Student",
      roll_number: stu?.roll_number ?? "-",
      admission_number: stu?.admission_number ?? "-",
      class_name: cls?.name ?? "-",
      section_name: sec?.name ?? "-",
      present: 0,
      absent: 0,
      total: 0,
    };
    cur.total += 1;
    if (r.status === "PRESENT") cur.present += 1;
    else cur.absent += 1;
    studentMap.set(r.student_id, cur);
  }
  const studentWise = Array.from(studentMap.values()).map((s) => ({
    ...s,
    percentage: s.total > 0 ? Math.round((s.present / s.total) * 1000) / 10 : 0,
  }));

  // Teacher-wise breakdown
  const teacherMap = new Map<
    string,
    {
      teacher_id: string;
      full_name: string;
      username: string;
      present: number;
      absent: number;
      leave: number;
      total: number;
    }
  >();
  for (const t of teacherAttRes.data ?? []) {
    const tr = t.teachers as unknown as {
      id: string;
      profiles: { full_name: string; username: string } | null;
    } | null;
    const cur = teacherMap.get(t.teacher_id) ?? {
      teacher_id: t.teacher_id,
      full_name: tr?.profiles?.full_name ?? "Teacher",
      username: tr?.profiles?.username ?? "-",
      present: 0,
      absent: 0,
      leave: 0,
      total: 0,
    };
    cur.total += 1;
    if (t.status === "PRESENT") cur.present += 1;
    else if (t.status === "ABSENT") cur.absent += 1;
    else cur.leave += 1;
    teacherMap.set(t.teacher_id, cur);
  }
  const teacherWise = Array.from(teacherMap.values()).map((t) => ({
    ...t,
    percentage: t.total > 0 ? Math.round((t.present / t.total) * 1000) / 10 : 0,
  }));

  // Date-wise trend
  const dateMap = new Map<string, { date: string; present: number; absent: number; total: number }>();
  for (const r of records) {
    const cur = dateMap.get(r.attendance_date) ?? {
      date: r.attendance_date,
      present: 0,
      absent: 0,
      total: 0,
    };
    cur.total += 1;
    if (r.status === "PRESENT") cur.present += 1;
    else cur.absent += 1;
    dateMap.set(r.attendance_date, cur);
  }
  const dateWise = Array.from(dateMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      ...d,
      percentage: d.total > 0 ? Math.round((d.present / d.total) * 1000) / 10 : 0,
    }));

  return NextResponse.json({
    period,
    startDate,
    endDate,
    classes: classesRes.data ?? [],
    summary: { totalMarked, totalPresent, totalAbsent, overallPct },
    classWise,
    studentWise,
    teacherWise,
    dateWise,
  });
}
