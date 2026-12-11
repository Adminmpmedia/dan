"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Users,
  CheckCircle2,
  XCircle,
  TrendingUp,
  ClipboardCheck,
  History,
} from "lucide-react";
import { fetchWithCache, getCachedData } from "@/lib/utils/fastFetch";

interface AssignedSection {
  class_id: string;
  section_id: string;
  class_name: string;
  section_name: string;
  subjects: string[];
  is_class_teacher: boolean;
  student_count?: number;
  marked_today?: boolean;
  present_today?: number;
  absent_today?: number;
}

interface TeacherDashboardData {
  profile: { full_name: string; username: string };
  currentSession: { name: string } | null;
  assignedSections: AssignedSection[];
  kpis: {
    assignedClassesCount: number;
    totalStudents: number;
    todayPresent: number;
    todayAbsent: number;
    attendancePercentage: number;
  };
  recentHistory: {
    date: string;
    class_id: string;
    section_id: string;
    class_name: string;
    section_name: string;
    present: number;
    absent: number;
    total: number;
  }[];
}

export default function TeacherDashboardPage() {
  const cachedInit = getCachedData<TeacherDashboardData>("/api/teacher/dashboard");
  const [data, setData] = useState<TeacherDashboardData | null>(cachedInit);
  const [loading, setLoading] = useState(!cachedInit);

  useEffect(() => {
    let active = true;
    fetchWithCache<TeacherDashboardData>("/api/teacher/dashboard", { freshWindowMs: 10000 })
      .then((d) => {
        if (active) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // Warm up Teacher Students & Attendance endpoints in background
    void fetchWithCache("/api/teacher/students", { freshWindowMs: 25000 });
    return () => {
      active = false;
    };
  }, []);

  const kpis = data?.kpis;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#0b1f4b] to-[#133273] rounded-3xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-[#f5b400] shadow-sm">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#f5b400]">
            Session {data?.currentSession?.name ?? "2026-2027"}
          </span>
          <h1 className="text-2xl font-extrabold mt-1">
            Welcome, {data?.profile?.full_name ?? "Teacher"}
          </h1>
          <p className="text-sm text-slate-200 mt-1">
            Manage attendance and review your assigned students at D.A.V Inter College.
          </p>
        </div>
        <Link
          href="/teacher/attendance"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#f5b400] hover:bg-amber-400 text-[#0b1f4b] font-extrabold text-sm shadow-md transition shrink-0"
        >
          <ClipboardCheck className="w-4 h-4" />
          Mark Today&apos;s Attendance
        </Link>
      </div>

      {/* 5 Overview KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard
          label="My Assigned Classes"
          value={loading ? "..." : String(kpis?.assignedClassesCount ?? 0)}
          icon={<BookOpen className="w-5 h-5 text-[#0b1f4b]" />}
          bg="bg-amber-50"
        />
        <StatCard
          label="Total Students"
          value={loading ? "..." : String(kpis?.totalStudents ?? 0)}
          icon={<Users className="w-5 h-5 text-[#1450c8]" />}
          bg="bg-blue-50"
        />
        <StatCard
          label="Today's Present"
          value={loading ? "..." : String(kpis?.todayPresent ?? 0)}
          icon={<CheckCircle2 className="w-5 h-5 text-green-600" />}
          bg="bg-green-50"
          valClass="text-green-700"
        />
        <StatCard
          label="Today's Absent"
          value={loading ? "..." : String(kpis?.todayAbsent ?? 0)}
          icon={<XCircle className="w-5 h-5 text-red-600" />}
          bg="bg-red-50"
          valClass="text-red-600"
        />
        <StatCard
          label="Attendance %"
          value={loading ? "..." : `${kpis?.attendancePercentage ?? 0}%`}
          icon={<TrendingUp className="w-5 h-5 text-[#0b1f4b]" />}
          bg="bg-slate-100"
        />
      </div>

      {/* Assigned Classes Grid */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-[#0b1f4b]">My Assigned Classes</h2>
        {loading ? (
          <p className="text-sm text-slate-500">Loading classes...</p>
        ) : (data?.assignedSections ?? []).length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            You have not been assigned any classes yet. Please contact the school Administrator.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data!.assignedSections.map((sec) => (
              <div
                key={`${sec.class_id}-${sec.section_id}`}
                className="bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-extrabold text-[#0b1f4b]">
                      {sec.class_name} — Section {sec.section_name}
                    </h3>
                    {sec.is_class_teacher && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-bold">
                        Class Teacher
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {sec.student_count ?? 0} Active Students
                    {sec.subjects.length > 0 ? ` · ${sec.subjects.join(", ")}` : ""}
                  </p>
                  {sec.marked_today ? (
                    <div className="mt-3 flex items-center gap-2 text-xs font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-green-100 text-green-700">
                        Marked Today ({sec.present_today}P / {sec.absent_today}A)
                      </span>
                    </div>
                  ) : (
                    <div className="mt-3 text-xs font-semibold text-amber-700">
                      Pending attendance for today
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <Link
                    href={`/teacher/attendance?class_id=${sec.class_id}&section_id=${sec.section_id}`}
                    className="flex-1 text-center py-2 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white text-xs font-bold transition"
                  >
                    {sec.marked_today ? "View Attendance" : "Mark Attendance"}
                  </Link>
                  <Link
                    href={`/teacher/students?class_id=${sec.class_id}&section_id=${sec.section_id}`}
                    className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0b1f4b] text-xs font-bold"
                  >
                    Students
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Attendance History */}
      <section className="bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-extrabold text-[#0b1f4b] flex items-center gap-2">
            <History className="w-4 h-4 text-[#1450c8]" />
            Recent Attendance History
          </h2>
          <Link href="/teacher/history" className="text-xs font-bold text-[#1450c8] hover:underline">
            View Full History
          </Link>
        </div>
        {(data?.recentHistory ?? []).length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No attendance history yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Class / Section</th>
                  <th className="py-2.5 pr-3">Present</th>
                  <th className="py-2.5 pr-3">Absent</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data!.recentHistory.map((h) => (
                  <tr key={`${h.date}-${h.class_id}-${h.section_id}`}>
                    <td className="py-2.5 pr-3 font-semibold">{h.date}</td>
                    <td className="py-2.5 pr-3 font-bold text-[#0b1f4b]">
                      {h.class_name} - {h.section_name}
                    </td>
                    <td className="py-2.5 pr-3 text-green-700 font-bold">{h.present}</td>
                    <td className="py-2.5 pr-3 text-red-600 font-bold">{h.absent}</td>
                    <td className="py-2.5 text-right">
                      <Link
                        href={`/teacher/attendance?class_id=${h.class_id}&section_id=${h.section_id}&date=${h.date}`}
                        className="text-xs font-bold text-[#1450c8] hover:underline"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  bg,
  valClass = "text-[#0b1f4b]",
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  bg: string;
  valClass?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#e4e9f2] p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className={`text-xl font-extrabold truncate ${valClass}`}>{value}</p>
        <p className="text-xs font-semibold text-slate-500 truncate">{label}</p>
      </div>
    </div>
  );
}
