import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const { searchParams } = new URL(request.url);
  const dateParam = searchParams.get("date") || new Date().toISOString().slice(0, 10);

  const sevenDaysAgo = new Date(dateParam + "T00:00:00");
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const start7 = sevenDaysAgo.toISOString().slice(0, 10);

  const sixMonthsStart = new Date(dateParam + "T00:00:00");
  sixMonthsStart.setMonth(sixMonthsStart.getMonth() - 5);
  sixMonthsStart.setDate(1);
  const start6M = sixMonthsStart.toISOString().slice(0, 10);

  const [
    sessionRes,
    studentsCountRes,
    teachersCountRes,
    classesCountRes,
    todayAttRes,
    teacherAttRes,
    pendingReqRes,
    activitiesRes,
    notificationsRes,
    rangeAttRes,
  ] = await Promise.all([
    supabase.from("academic_sessions").select("*").eq("is_current", true).maybeSingle(),
    supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    supabase.from("teachers").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("classes").select("id", { count: "exact", head: true }),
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
    supabase
      .from("attendance")
      .select("attendance_date, status")
      .gte("attendance_date", start6M)
      .lte("attendance_date", dateParam),
  ]);

  const currentSession = sessionRes.data ?? null;
  const totalStudents = studentsCountRes.count ?? 0;
  const totalTeachers = teachersCountRes.count ?? 0;
  const totalClasses = classesCountRes.count ?? 0;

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

  // Compute BOTH 7-day trend and 6-month analytics from the single rangeAttRes query
  const dayMap = new Map<string, { present: number; total: number }>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    dayMap.set(d.toISOString().slice(0, 10), { present: 0, total: 0 });
  }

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

  for (const row of rangeAttRes.data ?? []) {
    if (row.attendance_date >= start7) {
      const dEntry = dayMap.get(row.attendance_date);
      if (dEntry) {
        dEntry.total += 1;
        if (row.status === "PRESENT") dEntry.present += 1;
      }
    }
    const mKey = row.attendance_date.slice(0, 7);
    const mEntry = monthMap.get(mKey);
    if (mEntry) {
      mEntry.total += 1;
      if (row.status === "PRESENT") mEntry.present += 1;
    }
  }

  const weeklyTrend = Array.from(dayMap.entries()).map(([date, stats]) => ({
    date,
    label: new Date(date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" }),
    present: stats.present,
    total: stats.total,
    percentage: stats.total > 0 ? Math.round((stats.present / stats.total) * 1000) / 10 : 0,
  }));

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
