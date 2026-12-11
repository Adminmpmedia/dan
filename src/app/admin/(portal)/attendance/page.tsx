"use client";

import React, { useEffect, useState } from "react";
import { CalendarCheck, Save } from "lucide-react";

interface StudentAttRow {
  student: {
    id: string;
    full_name: string;
    roll_number: string;
    class_id: string;
    section_id: string;
    classes: { name: string } | null;
    sections: { name: string } | null;
  };
  attendance: { status: "PRESENT" | "ABSENT" } | null;
}

interface TeacherAttRow {
  teacher: {
    id: string;
    employee_code: string | null;
    profiles: { full_name: string; username: string } | null;
  };
  attendance: { status: "PRESENT" | "ABSENT" | "LEAVE"; check_in_time: string | null } | null;
}

export default function AdminAttendancePage() {
  const [mode, setMode] = useState<"students" | "teachers">("students");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [sections, setSections] = useState<{ id: string; class_id: string; name: string }[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");

  const [studentRows, setStudentRows] = useState<StudentAttRow[]>([]);
  const [studentStatuses, setStudentStatuses] = useState<Record<string, "PRESENT" | "ABSENT">>({});
  const [teacherRows, setTeacherRows] = useState<TeacherAttRow[]>([]);
  const [teacherStatuses, setTeacherStatuses] = useState<
    Record<string, { status: "PRESENT" | "ABSENT" | "LEAVE"; check_in_time: string }>
  >({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    fetch("/api/admin/academics")
      .then((r) => r.json())
      .then((d) => {
        setClasses(d.classes ?? []);
        setSections(d.sections ?? []);
      });
  }, []);

  async function loadData() {
    setLoading(true);
    setFeedback("");
    const params = new URLSearchParams({ mode, date });
    if (classId) params.set("class_id", classId);
    if (sectionId) params.set("section_id", sectionId);
    const res = await fetch(`/api/admin/attendance?${params.toString()}`);
    const data = await res.json();

    if (mode === "students") {
      const rows: StudentAttRow[] = data.rows ?? [];
      setStudentRows(rows);
      const map: Record<string, "PRESENT" | "ABSENT"> = {};
      for (const r of rows) {
        map[r.student.id] = r.attendance?.status ?? "PRESENT";
      }
      setStudentStatuses(map);
    } else {
      const rows: TeacherAttRow[] = data.rows ?? [];
      setTeacherRows(rows);
      const map: Record<
        string,
        { status: "PRESENT" | "ABSENT" | "LEAVE"; check_in_time: string }
      > = {};
      for (const r of rows) {
        map[r.teacher.id] = {
          status: r.attendance?.status ?? "PRESENT",
          check_in_time: r.attendance?.check_in_time ?? "08:00",
        };
      }
      setTeacherStatuses(map);
    }
    setLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, date, classId, sectionId]);

  async function handleSave() {
    setSaving(true);
    setFeedback("");
    const payload =
      mode === "students"
        ? {
            mode: "students",
            date,
            records: studentRows.map((r) => ({
              student_id: r.student.id,
              class_id: r.student.class_id,
              section_id: r.student.section_id,
              status: studentStatuses[r.student.id] ?? "PRESENT",
            })),
          }
        : {
            mode: "teachers",
            date,
            records: teacherRows.map((r) => ({
              teacher_id: r.teacher.id,
              status: teacherStatuses[r.teacher.id]?.status ?? "PRESENT",
              check_in_time: teacherStatuses[r.teacher.id]?.check_in_time || null,
            })),
          };

    const res = await fetch("/api/admin/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      setFeedback("Attendance records saved and updated.");
      await loadData();
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0b1f4b]">Attendance Center</h2>
          <p className="text-sm text-slate-500">
            View, manage, and correct student attendance and daily teacher attendance.
          </p>
        </div>

        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1">
          <button
            onClick={() => setMode("students")}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              mode === "students" ? "bg-[#0b1f4b] text-[#f5b400]" : "text-slate-600"
            }`}
          >
            Student Attendance
          </button>
          <button
            onClick={() => setMode("teachers")}
            className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              mode === "teachers" ? "bg-[#0b1f4b] text-[#f5b400]" : "text-slate-600"
            }`}
          >
            Teacher Attendance
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm font-semibold">
          {feedback}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-3.5 rounded-2xl border border-[#e4e9f2]">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
        />
        {mode === "students" && (
          <>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId("");
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="">All Sections</option>
              {sections
                .filter((s) => !classId || s.class_id === classId)
                .map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
            </select>
          </>
        )}
        <button
          onClick={handleSave}
          disabled={saving || (mode === "students" ? studentRows.length === 0 : teacherRows.length === 0)}
          className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0b1f4b] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4 text-[#f5b400]" />
          {saving ? "Saving..." : "Save Attendance"}
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-[#e4e9f2] shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading attendance...</p>
        ) : mode === "students" ? (
          studentRows.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">No students match this filter.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="px-4 py-3">Roll No.</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Class / Sec</th>
                    <th className="px-4 py-3">Recorded State</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentRows.map((r) => {
                    const st = studentStatuses[r.student.id] ?? "PRESENT";
                    return (
                      <tr key={r.student.id}>
                        <td className="px-4 py-3 font-mono font-bold">{r.student.roll_number}</td>
                        <td className="px-4 py-3 font-bold text-[#0b1f4b]">{r.student.full_name}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {r.student.classes?.name} - {r.student.sections?.name}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {r.attendance ? (
                            <span className="text-green-700 font-semibold">Saved</span>
                          ) : (
                            <span className="text-slate-400">Not marked yet</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              onClick={() =>
                                setStudentStatuses((p) => ({ ...p, [r.student.id]: "PRESENT" }))
                              }
                              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                st === "PRESENT"
                                  ? "bg-green-600 text-white"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              PRESENT
                            </button>
                            <button
                              onClick={() =>
                                setStudentStatuses((p) => ({ ...p, [r.student.id]: "ABSENT" }))
                              }
                              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                st === "ABSENT"
                                  ? "bg-red-600 text-white"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              ABSENT
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : teacherRows.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No active teachers found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-4 py-3">Teacher</th>
                  <th className="px-4 py-3">Check-in Time</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teacherRows.map((r) => {
                  const cur = teacherStatuses[r.teacher.id] ?? {
                    status: "PRESENT",
                    check_in_time: "08:00",
                  };
                  return (
                    <tr key={r.teacher.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#0b1f4b]">
                          {r.teacher.profiles?.full_name}
                        </p>
                        <p className="text-xs text-slate-500">@{r.teacher.profiles?.username}</p>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="time"
                          value={cur.check_in_time}
                          onChange={(e) =>
                            setTeacherStatuses((p) => ({
                              ...p,
                              [r.teacher.id]: { ...cur, check_in_time: e.target.value },
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {(["PRESENT", "ABSENT", "LEAVE"] as const).map((s) => (
                            <button
                              key={s}
                              onClick={() =>
                                setTeacherStatuses((p) => ({
                                  ...p,
                                  [r.teacher.id]: { ...cur, status: s },
                                }))
                              }
                              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                                cur.status === s
                                  ? s === "PRESENT"
                                    ? "bg-green-600 text-white"
                                    : s === "LEAVE"
                                    ? "bg-amber-500 text-white"
                                    : "bg-red-600 text-white"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
