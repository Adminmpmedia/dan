import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const { searchParams } = new URL(request.url);
  const dateParam = searchParams.get("date") || new Date().toISOString().slice(0, 10);

  const { data: currentSession } = await supabase
    .from("academic_sessions")
    .select("*")
    .eq("is_current", true)
    .maybeSingle();

  const sessionId = currentSession?.id ?? null;

  const [
    studentsRes,
    teachersRes,
    classesRes,
    todayAttRes,
    teacherAttRes,
    pendingReqRes,
    activitiesRes,
    notificationsRes,
  ] = await Promise.all([
    sessionId
      ? supabase
          .from("students")
          .select("id, full_name, roll_number, class_id, section_id", { count: "exact" })
          .eq("academic_session_id", sessionId)
          .eq("status", "active")
      : supabase
          .from("students")
          .select("id, full_name, roll_number, class_id, section_id", { count: "exact" })
          .eq("status", "active"),
    supabase
      .from("teachers")
      .select("id, is_active, profiles(full_name, username, avatar_url)")
      .eq("is_active", true),
    sessionId
      ? supabase
          .from("classes")
          .select("id, name", { count: "exact" })
          .eq("academic_session_id", sessionId)
      : supabase.from("classes").select("id, name", { count: "exact" }),
    supabase
      .from("attendance")
      .select(
        "id, student_id, status, attendance_date, students(full_name, roll_number, classes(name), sections(name))"
      )
      .eq("attendance_date", dateParam),
    supabase
      .from("teacher_attendance")
      .select("id, teacher_id, status, check_in_time, teachers(profiles(full_name, avatar_url))")
      .eq("attendance_date", dateParam),
    supabase
      .from("teacher_signup_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING"),
    supabase
      .from("audit_logs")
      .select("id, action, entity_type, actor_role, details, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .in("recipient_role", ["admin", "all"])
      .eq("is_read", false),
  ]);

  const totalStudents = studentsRes.count ?? 0;
  const totalTeachers = teachersRes.data?.length ?? 0;
  const totalClasses = classesRes.count ?? 0;

  const todayAtt = todayAttRes.data ?? [];
  const presentStudents = todayAtt.filter((a) => a.status === "PRESENT").length;
  const absentStudents = todayAtt.filter((a) => a.status === "ABSENT").length;
  const markedCount = presentStudents + absentStudents;
  const todayAttendancePercentage =
    markedCount > 0 ? Math.round((presentStudents / markedCount) * 1000) / 10 : 0;

  const absentList = todayAtt
    .filter((a) => a.status === "ABSENT")
    .slice(0, 8)
    .map((a) => {
      const stu = a.students as unknown as {
        full_name: string;
        roll_number: string;
        classes: { name: string } | null;
        sections: { name: string } | null;
      } | null;
      return {
        id: a.id,
        student_id: a.student_id,
        roll_number: stu?.roll_number ?? "-",
        full_name: stu?.full_name ?? "Student",
        class_name: stu?.classes?.name ?? "-",
        section_name: stu?.sections?.name ?? "-",
      };
    });

  // 7-day real attendance trend
  const sevenDaysAgo = new Date(dateParam);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const start7 = sevenDaysAgo.toISOString().slice(0, 10);

  const { data: weekRows } = await supabase
    .from("attendance")
    .select("attendance_date, status")
    .gte("attendance_date", start7)
    .lte("attendance_date", dateParam);

  const dayMap = new Map<string, { present: number; total: number }>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    dayMap.set(d.toISOString().slice(0, 10), { present: 0, total: 0 });
  }
  for (const row of weekRows ?? []) {
    const entry = dayMap.get(row.attendance_date);
    if (entry) {
      entry.total += 1;
      if (row.status === "PRESENT") entry.present += 1;
    }
  }
  const weeklyTrend = Array.from(dayMap.entries()).map(([date, stats]) => ({
    date,
    label: new Date(date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" }),
    present: stats.present,
    total: stats.total,
    percentage: stats.total > 0 ? Math.round((stats.present / stats.total) * 1000) / 10 : 0,
  }));

  // 6-month real attendance analytics
  const sixMonthsStart = new Date(dateParam);
  sixMonthsStart.setMonth(sixMonthsStart.getMonth() - 5);
  sixMonthsStart.setDate(1);
  const { data: monthRows } = await supabase
    .from("attendance")
    .select("attendance_date, status")
    .gte("attendance_date", sixMonthsStart.toISOString().slice(0, 10))
    .lte("attendance_date", dateParam);

  const monthMap = new Map<string, { label: string; present: number; total: number }>();
  for (let i = 0; i < 6; i++) {
    const d = new Date(sixMonthsStart);
    d.setMonth(sixMonthsStart.getMonth() + i);
    const key = d.toISOString().slice(0, 7);
    monthMap.set(key, {
      label: d.toLocaleDateString("en-IN", { month: "short" }),
      present: 0,
      total: 0,
    });
  }
  for (const row of monthRows ?? []) {
    const key = row.attendance_date.slice(0, 7);
    const entry = monthMap.get(key);
    if (entry) {
      entry.total += 1;
      if (row.status === "PRESENT") entry.present += 1;
    }
  }
  const monthlyAnalytics = Array.from(monthMap.entries()).map(([month, s]) => ({
    month,
    label: s.label,
    percentage: s.total > 0 ? Math.round((s.present / s.total) * 1000) / 10 : 0,
    total: s.total,
  }));

  return NextResponse.json({
    date: dateParam,
    currentSession,
    kpis: {
      totalStudents,
      totalTeachers,
      totalClasses,
      presentStudents,
      absentStudents,
      markedCount,
      todayAttendancePercentage,
      teachersPresent: (teacherAttRes.data ?? []).filter((t) => t.status === "PRESENT").length,
      pendingApprovals: pendingReqRes.count ?? 0,
      unreadNotifications: notificationsRes.count ?? 0,
    },
    weeklyTrend,
    monthlyAnalytics,
    absentList,
    liveTeacherAttendance: (teacherAttRes.data ?? []).slice(0, 6),
    recentActivities: activitiesRes.data ?? [],
  });
}
