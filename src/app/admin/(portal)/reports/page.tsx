"use client";

import React, { useEffect, useState } from "react";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { exportToExcel, exportToPdf } from "@/lib/utils/export";
import { fetchWithCache, getCachedData } from "@/lib/utils/fastFetch";

interface ReportPayload {
  period: string;
  startDate: string;
  endDate: string;
  classes: { id: string; name: string }[];
  summary: {
    totalMarked: number;
    totalPresent: number;
    totalAbsent: number;
    overallPct: number;
  };
  classWise: {
    class_id: string;
    class_name: string;
    present: number;
    absent: number;
    total: number;
    percentage: number;
  }[];
  studentWise: {
    student_id: string;
    full_name: string;
    roll_number: string;
    admission_number: string;
    class_name: string;
    section_name: string;
    present: number;
    absent: number;
    total: number;
    percentage: number;
  }[];
  teacherWise: {
    teacher_id: string;
    full_name: string;
    username: string;
    present: number;
    absent: number;
    leave: number;
    total: number;
    percentage: number;
  }[];
}

export default function AdminReportsPage() {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [classId, setClassId] = useState("");
  const [view, setView] = useState<"students" | "classes" | "teachers">("students");

  const reportUrl = (() => {
    const params = new URLSearchParams({ period, date });
    if (classId) params.set("class_id", classId);
    return `/api/admin/reports?${params.toString()}`;
  })();
  const initialCached = getCachedData<ReportPayload>(reportUrl);
  const [data, setData] = useState<ReportPayload | null>(initialCached);
  const [loading, setLoading] = useState(!initialCached);

  useEffect(() => {
    let active = true;
    const cached = getCachedData<ReportPayload>(reportUrl);
    if (cached) {
      Promise.resolve().then(() => {
        if (active) {
          setData(cached);
          setLoading(false);
        }
      });
    }
    fetchWithCache<ReportPayload>(reportUrl, { freshWindowMs: 15000 })
      .then((d) => {
        if (active) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reportUrl]);

  function handleExportPdf() {
    if (!data) return;
    if (view === "students") {
      exportToPdf({
        filename: `dav-student-attendance-${period}-${date}`,
        title: `Student Attendance Report (${period.toUpperCase()})`,
        subtitle: `Period: ${data.startDate} to ${data.endDate}`,
        summary: [
          `Total Marked: ${data.summary.totalMarked}`,
          `Present: ${data.summary.totalPresent}`,
          `Absent: ${data.summary.totalAbsent}`,
          `Overall: ${data.summary.overallPct}%`,
        ],
        columns: [
          { header: "Roll No.", key: "roll_number" },
          { header: "Student Name", key: "full_name" },
          { header: "Class", key: "class_name" },
          { header: "Sec", key: "section_name" },
          { header: "Present", key: "present" },
          { header: "Absent", key: "absent" },
          { header: "Total", key: "total" },
          { header: "Attendance %", key: "percentage" },
        ],
        rows: data.studentWise.map((s) => ({ ...s, percentage: `${s.percentage}%` })),
      });
    } else if (view === "classes") {
      exportToPdf({
        filename: `dav-class-attendance-${period}-${date}`,
        title: `Class-wise Attendance Report (${period.toUpperCase()})`,
        subtitle: `Period: ${data.startDate} to ${data.endDate}`,
        columns: [
          { header: "Class", key: "class_name" },
          { header: "Present", key: "present" },
          { header: "Absent", key: "absent" },
          { header: "Total Records", key: "total" },
          { header: "Attendance %", key: "percentage" },
        ],
        rows: data.classWise.map((c) => ({ ...c, percentage: `${c.percentage}%` })),
      });
    } else {
      exportToPdf({
        filename: `dav-teacher-attendance-${period}-${date}`,
        title: `Teacher Attendance Report (${period.toUpperCase()})`,
        subtitle: `Period: ${data.startDate} to ${data.endDate}`,
        columns: [
          { header: "Teacher Name", key: "full_name" },
          { header: "Username", key: "username" },
          { header: "Present", key: "present" },
          { header: "Absent", key: "absent" },
          { header: "Leave", key: "leave" },
          { header: "Attendance %", key: "percentage" },
        ],
        rows: data.teacherWise.map((t) => ({ ...t, percentage: `${t.percentage}%` })),
      });
    }
  }

  function handleExportExcel() {
    if (!data) return;
    if (view === "students") {
      exportToExcel(
        `dav-student-attendance-${period}-${date}`,
        "Student Attendance",
        [
          { header: "Roll Number", key: "roll_number" },
          { header: "Student Name", key: "full_name" },
          { header: "Admission No", key: "admission_number" },
          { header: "Class", key: "class_name" },
          { header: "Section", key: "section_name" },
          { header: "Present", key: "present" },
          { header: "Absent", key: "absent" },
          { header: "Total", key: "total" },
          { header: "Percentage %", key: "percentage" },
        ],
        data.studentWise
      );
    } else if (view === "classes") {
      exportToExcel(
        `dav-class-attendance-${period}-${date}`,
        "Class Attendance",
        [
          { header: "Class", key: "class_name" },
          { header: "Present", key: "present" },
          { header: "Absent", key: "absent" },
          { header: "Total", key: "total" },
          { header: "Percentage %", key: "percentage" },
        ],
        data.classWise
      );
    } else {
      exportToExcel(
        `dav-teacher-attendance-${period}-${date}`,
        "Teacher Attendance",
        [
          { header: "Teacher Name", key: "full_name" },
          { header: "Username", key: "username" },
          { header: "Present", key: "present" },
          { header: "Absent", key: "absent" },
          { header: "Leave", key: "leave" },
          { header: "Percentage %", key: "percentage" },
        ],
        data.teacherWise
      );
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0b1f4b]">Reports & Analytics</h2>
          <p className="text-sm text-slate-500">
            Daily, weekly, and monthly attendance analytics computed directly from live database records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0b1f4b] text-white text-xs font-bold cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-[#f5b400]" />
            Download PDF
          </button>
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Excel
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-3.5 rounded-2xl border border-[#e4e9f2]">
        <div className="inline-flex bg-slate-100 rounded-xl p-1">
          {(["daily", "weekly", "monthly"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                period === p ? "bg-[#0b1f4b] text-[#f5b400]" : "text-slate-600"
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
        />

        <select
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
        >
          <option value="">All Classes</option>
          {(data?.classes ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <div className="ml-auto inline-flex bg-slate-100 rounded-xl p-1">
          {(
            [
              { id: "students", label: "Student-wise" },
              { id: "classes", label: "Class-wise" },
              { id: "teachers", label: "Teacher-wise" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setView(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                view === t.id ? "bg-[#1450c8] text-white" : "text-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#e4e9f2] p-4">
          <p className="text-xs font-semibold text-slate-500">Range</p>
          <p className="text-sm font-extrabold text-[#0b1f4b] mt-1">
            {data ? `${data.startDate} → ${data.endDate}` : "..."}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#e4e9f2] p-4">
          <p className="text-xs font-semibold text-slate-500">Present Records</p>
          <p className="text-2xl font-extrabold text-green-700 mt-1">
            {data?.summary.totalPresent ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#e4e9f2] p-4">
          <p className="text-xs font-semibold text-slate-500">Absent Records</p>
          <p className="text-2xl font-extrabold text-red-600 mt-1">
            {data?.summary.totalAbsent ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#e4e9f2] p-4">
          <p className="text-xs font-semibold text-slate-500">Overall Attendance %</p>
          <p className="text-2xl font-extrabold text-[#0b1f4b] mt-1">
            {data?.summary.overallPct ?? 0}%
          </p>
        </div>
      </div>

      {/* Report Table */}
      <div className="bg-white rounded-2xl border border-[#e4e9f2] overflow-hidden shadow-xs">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Generating report...</p>
        ) : view === "students" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Present</th>
                  <th className="px-4 py-3">Absent</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Attendance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.studentWise ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-xs text-slate-500">
                      No attendance records found for this range.
                    </td>
                  </tr>
                ) : (
                  data!.studentWise.map((s) => (
                    <tr key={s.student_id}>
                      <td className="px-4 py-3 font-mono font-bold">{s.roll_number}</td>
                      <td className="px-4 py-3 font-bold text-[#0b1f4b]">{s.full_name}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {s.class_name} - {s.section_name}
                      </td>
                      <td className="px-4 py-3 text-green-700 font-bold">{s.present}</td>
                      <td className="px-4 py-3 text-red-600 font-bold">{s.absent}</td>
                      <td className="px-4 py-3">{s.total}</td>
                      <td className="px-4 py-3 font-extrabold text-[#0b1f4b]">{s.percentage}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : view === "classes" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Present</th>
                  <th className="px-4 py-3">Absent</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.classWise ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-xs text-slate-500">
                      No class-wise records found.
                    </td>
                  </tr>
                ) : (
                  data!.classWise.map((c) => (
                    <tr key={c.class_id}>
                      <td className="px-4 py-3 font-bold text-[#0b1f4b]">{c.class_name}</td>
                      <td className="px-4 py-3 text-green-700 font-bold">{c.present}</td>
                      <td className="px-4 py-3 text-red-600 font-bold">{c.absent}</td>
                      <td className="px-4 py-3">{c.total}</td>
                      <td className="px-4 py-3 font-extrabold text-[#0b1f4b]">{c.percentage}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-4 py-3">Teacher</th>
                  <th className="px-4 py-3">Present</th>
                  <th className="px-4 py-3">Absent</th>
                  <th className="px-4 py-3">Leave</th>
                  <th className="px-4 py-3">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.teacherWise ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-xs text-slate-500">
                      No teacher attendance records found.
                    </td>
                  </tr>
                ) : (
                  data!.teacherWise.map((t) => (
                    <tr key={t.teacher_id}>
                      <td className="px-4 py-3 font-bold text-[#0b1f4b]">{t.full_name}</td>
                      <td className="px-4 py-3 text-green-700 font-bold">{t.present}</td>
                      <td className="px-4 py-3 text-red-600 font-bold">{t.absent}</td>
                      <td className="px-4 py-3 text-amber-700 font-bold">{t.leave}</td>
                      <td className="px-4 py-3 font-extrabold text-[#0b1f4b]">{t.percentage}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
