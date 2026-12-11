"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  XCircle,
  TrendingUp,
  UserPlus,
  Calendar,
  Activity,
  BarChart3,
  ShieldCheck,
} from "lucide-react";
import { fetchWithCache, getCachedData } from "@/lib/utils/fastFetch";

interface OverviewData {
  date: string;
  currentSession: { id: string; name: string } | null;
  kpis: {
    totalStudents: number;
    totalTeachers: number;
    totalClasses: number;
    presentStudents: number;
    absentStudents: number;
    markedCount: number;
    todayAttendancePercentage: number;
    teachersPresent: number;
    pendingApprovals: number;
  };
  weeklyTrend: { date: string; label: string; present: number; total: number; percentage: number }[];
  monthlyAnalytics: { month: string; label: string; percentage: number; total: number }[];
  absentList: {
    id: string;
    roll_number: string;
    full_name: string;
    class_name: string;
    section_name: string;
  }[];
  liveTeacherAttendance: {
    id: string;
    status: string;
    check_in_time: string | null;
    teachers: { profiles: { full_name: string } | null } | null;
  }[];
  recentActivities: {
    id: string;
    action: string;
    entity_type: string;
    actor_role: string | null;
    created_at: string;
  }[];
}

export default function AdminDashboardPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const initialCache = getCachedData<OverviewData>(`/api/admin/overview?date=${date}`);
  const [data, setData] = useState<OverviewData | null>(initialCache);
  const [loading, setLoading] = useState(!initialCache);

  useEffect(() => {
    let active = true;
    const url = `/api/admin/overview?date=${date}`;
    const cached = getCachedData<OverviewData>(url);
    if (cached) {
      Promise.resolve().then(() => {
        if (active) {
          setData(cached);
          setLoading(false);
        }
      });
    }
    fetchWithCache<OverviewData>(url, { freshWindowMs: 8000 })
      .then((d) => {
        if (active) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // Background warm-up for frequently clicked Admin tabs
    void fetchWithCache("/api/admin/academics", { freshWindowMs: 25000 });
    void fetchWithCache("/api/admin/students", { freshWindowMs: 20000 });
    void fetchWithCache("/api/admin/teachers", { freshWindowMs: 20000 });
    return () => {
      active = false;
    };
  }, [date]);

  const kpis = data?.kpis;
  const pct = kpis?.todayAttendancePercentage ?? 0;

  // Build SVG path for weekly trend
  const trend = data?.weeklyTrend ?? [];
  const chartW = 360;
  const chartH = 120;
  const points = trend.map((pt, idx) => {
    const x = trend.length > 1 ? (idx / (trend.length - 1)) * (chartW - 24) + 12 : chartW / 2;
    const y = chartH - 16 - (pt.percentage / 100) * (chartH - 32);
    return { x, y, ...pt };
  });
  const linePath =
    points.length > 0
      ? points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ")
      : "";
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${chartH - 12} L ${points[0].x} ${chartH - 12} Z`
      : "";

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const todayObj = new Date(date + "T00:00:00");
  const monthLabel = todayObj.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Greeting & Date Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0b1f4b]">
            Admin Dashboard Overview
          </h2>
          <p className="text-sm text-slate-500">
            Live school statistics for session{" "}
            <span className="font-bold text-[#0b1f4b]">
              {data?.currentSession?.name ?? "2026-2027"}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <label className="text-xs font-bold text-slate-500 uppercase">Date:</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-[#0b1f4b]"
          />
        </div>
      </div>

      {/* Pending Approvals Alert Banner */}
      {(kpis?.pendingApprovals ?? 0) > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0" />
            <p className="text-sm font-semibold text-amber-900">
              {kpis?.pendingApprovals} teacher registration request(s) waiting for your approval.
            </p>
          </div>
          <Link
            href="/admin/approvals"
            className="px-4 py-1.5 rounded-xl bg-[#0b1f4b] text-[#f5b400] text-xs font-bold self-start sm:self-auto"
          >
            Review Requests →
          </Link>
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          title="Total Students"
          value={loading ? "..." : String(kpis?.totalStudents ?? 0)}
          icon={<GraduationCap className="w-5 h-5 text-[#1450c8]" />}
          badgeBg="bg-blue-50"
        />
        <KpiCard
          title="Total Teachers"
          value={loading ? "..." : String(kpis?.totalTeachers ?? 0)}
          icon={<Users className="w-5 h-5 text-amber-600" />}
          badgeBg="bg-amber-50"
        />
        <KpiCard
          title="Total Classes"
          value={loading ? "..." : String(kpis?.totalClasses ?? 0)}
          icon={<BookOpen className="w-5 h-5 text-[#0b1f4b]" />}
          badgeBg="bg-slate-100"
        />
        <KpiCard
          title="Present Today"
          value={loading ? "..." : String(kpis?.presentStudents ?? 0)}
          icon={<CheckCircle2 className="w-5 h-5 text-green-600" />}
          badgeBg="bg-green-50"
          valueColor="text-green-700"
        />
        <KpiCard
          title="Absent Today"
          value={loading ? "..." : String(kpis?.absentStudents ?? 0)}
          icon={<XCircle className="w-5 h-5 text-red-600" />}
          badgeBg="bg-red-50"
          valueColor="text-red-600"
        />
        <KpiCard
          title="Attendance %"
          value={loading ? "..." : `${pct}%`}
          icon={<TrendingUp className="w-5 h-5 text-[#1450c8]" />}
          badgeBg="bg-indigo-50"
          valueColor="text-[#0b1f4b]"
        />
      </div>

      {/* Row 2: Weekly Attendance Overview + Live Teacher Attendance + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Attendance Overview Chart + Gauge */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0b1f4b]">Attendance Overview</h3>
              <p className="text-xs text-slate-500">Last 7 days student attendance trend</p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-[#0b1f4b]">
              7 Days
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="flex-1 w-full">
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-36 overflow-visible">
                <defs>
                  <linearGradient id="attAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1450c8" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#1450c8" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {areaPath && <path d={areaPath} fill="url(#attAreaGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#1450c8"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {points.map((p) => (
                  <g key={p.date}>
                    <circle cx={p.x} cy={p.y} r="4" fill="#ffffff" stroke="#1450c8" strokeWidth="2.5" />
                    <text
                      x={p.x}
                      y={chartH}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-semibold"
                    >
                      {p.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div className="shrink-0 flex flex-col items-center">
              <div className="relative w-28 h-28 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="10" />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-extrabold text-[#0b1f4b]">{pct}%</span>
                  <span className="text-[10px] text-slate-500 font-semibold">Today</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Teacher Attendance */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0b1f4b]">Live Teacher Attendance</h3>
            <Link href="/admin/attendance?tab=teachers" className="text-xs font-bold text-[#1450c8] hover:underline">
              View All
            </Link>
          </div>
          <div className="space-y-2.5 flex-1">
            {(data?.liveTeacherAttendance ?? []).length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                No teacher attendance recorded for {date}.{" "}
                <Link href="/admin/attendance?tab=teachers" className="text-[#1450c8] font-semibold underline">
                  Mark now
                </Link>
              </div>
            ) : (
              data!.liveTeacherAttendance.map((ta) => (
                <div
                  key={ta.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0b1f4b] truncate">
                      {ta.teachers?.profiles?.full_name ?? "Teacher"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {ta.check_in_time ? `Check-in: ${ta.check_in_time}` : "Recorded"}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      ta.status === "PRESENT"
                        ? "bg-green-100 text-green-700"
                        : ta.status === "LEAVE"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {ta.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions + Calendar Header */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#1450c8]" />
              <span className="text-sm font-bold text-[#0b1f4b]">{monthLabel}</span>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-[#0b1f4b] text-[#f5b400] text-xs font-bold">
              {todayObj.getDate()}
            </span>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#0b1f4b] mb-3">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/admin/students"
                className="p-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1450c8] text-xs font-bold flex flex-col items-center gap-1.5 text-center transition"
              >
                <GraduationCap className="w-4 h-4" />
                Add Student
              </Link>
              <Link
                href="/admin/teachers"
                className="p-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold flex flex-col items-center gap-1.5 text-center transition"
              >
                <UserPlus className="w-4 h-4" />
                Add Teacher
              </Link>
              <Link
                href="/admin/classes"
                className="p-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b1f4b] text-xs font-bold flex flex-col items-center gap-1.5 text-center transition"
              >
                <BookOpen className="w-4 h-4" />
                Manage Classes
              </Link>
              <Link
                href="/admin/reports"
                className="p-3 rounded-xl bg-green-50 hover:bg-green-100 text-green-700 text-xs font-bold flex flex-col items-center gap-1.5 text-center transition"
              >
                <BarChart3 className="w-4 h-4" />
                Export Reports
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Today's Breakdown + 6-Month Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs">
          <h3 className="text-base font-bold text-[#0b1f4b] mb-4">Today&apos;s Student Statistics</h3>
          <div className="flex items-center gap-6">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center rounded-full bg-slate-50 border-8 border-slate-100">
              <div className="text-center">
                <p className="text-2xl font-extrabold text-[#0b1f4b]">{kpis?.markedCount ?? 0}</p>
                <p className="text-[11px] font-semibold text-slate-500">Marked</p>
              </div>
            </div>
            <div className="flex-1 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <span className="w-3 h-3 rounded-full bg-green-600" />
                  Present
                </span>
                <span className="font-bold text-green-700">{kpis?.presentStudents ?? 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <span className="w-3 h-3 rounded-full bg-red-600" />
                  Absent
                </span>
                <span className="font-bold text-red-600">{kpis?.absentStudents ?? 0}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="font-semibold text-slate-500">Unmarked</span>
                <span className="font-bold text-[#0b1f4b]">
                  {Math.max(0, (kpis?.totalStudents ?? 0) - (kpis?.markedCount ?? 0))}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0b1f4b]">6-Month Attendance Analytics</h3>
              <p className="text-xs text-slate-500">Monthly percentage based on recorded sessions</p>
            </div>
          </div>
          <div className="grid grid-cols-6 gap-3 items-end h-40 pt-4">
            {(data?.monthlyAnalytics ?? []).map((m) => (
              <div key={m.month} className="flex flex-col items-center h-full justify-end gap-1.5">
                <span className="text-[11px] font-bold text-[#0b1f4b]">{m.percentage}%</span>
                <div className="w-full max-w-[44px] bg-slate-100 rounded-t-xl h-28 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-gradient-to-t from-[#1450c8] to-[#3b82f6] rounded-t-xl transition-all"
                    style={{ height: `${Math.max(4, m.percentage)}%` }}
                  />
                </div>
                <span className="text-xs font-semibold text-slate-500">{m.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 4: Absent Students Today + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0b1f4b]">Absent Students (Today)</h3>
            <Link href="/admin/attendance" className="text-xs font-bold text-[#1450c8] hover:underline">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="py-2 pr-3">Roll No.</th>
                  <th className="py-2 pr-3">Student Name</th>
                  <th className="py-2 pr-3">Class</th>
                  <th className="py-2">Section</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.absentList ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                      No absent students recorded for {date}.
                    </td>
                  </tr>
                ) : (
                  data!.absentList.map((s) => (
                    <tr key={s.id} className="bg-red-50/40">
                      <td className="py-2.5 pr-3 font-mono text-xs font-bold text-slate-700">
                        {s.roll_number}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-[#0b1f4b]">{s.full_name}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{s.class_name}</td>
                      <td className="py-2.5 text-slate-600">{s.section_name}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#e4e9f2] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0b1f4b]">Recent Activities</h3>
            <Activity className="w-4 h-4 text-[#1450c8]" />
          </div>
          <div className="space-y-3">
            {(data?.recentActivities ?? []).length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No recent audit logs.</p>
            ) : (
              data!.recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0b1f4b] truncate">
                      {act.action.replaceAll("_", " ")}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {act.entity_type} · {act.actor_role ?? "system"}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(act.created_at).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  icon,
  badgeBg,
  valueColor = "text-[#0b1f4b]",
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  badgeBg: string;
  valueColor?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#e4e9f2] p-4 shadow-xs flex items-center gap-3.5">
      <div className={`w-11 h-11 rounded-xl ${badgeBg} flex items-center justify-center shrink-0`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className={`text-xl font-extrabold truncate ${valueColor}`}>{value}</p>
        <p className="text-xs font-semibold text-slate-500 truncate">{title}</p>
      </div>
    </div>
  );
}
