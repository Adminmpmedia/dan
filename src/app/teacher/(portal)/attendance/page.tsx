"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Save,
  Lock,
  CheckCheck,
} from "lucide-react";
import { invalidateCache } from "@/lib/utils/fastFetch";

interface AssignedSection {
  class_id: string;
  section_id: string;
  class_name: string;
  section_name: string;
}

interface AttendanceRow {
  student_id: string;
  roll_number: string;
  full_name: string;
  admission_number: string;
  father_name: string;
  status: "PRESENT" | "ABSENT";
}

function AttendanceMarkingInner() {
  const searchParams = useSearchParams();
  const [sections, setSections] = useState<AssignedSection[]>([]);
  const [classId, setClassId] = useState(searchParams.get("class_id") ?? "");
  const [sectionId, setSectionId] = useState(searchParams.get("section_id") ?? "");
  const [date, setDate] = useState(
    searchParams.get("date") || new Date().toISOString().slice(0, 10)
  );

  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmAllAbsent, setConfirmAllAbsent] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  async function loadAttendance(cId = classId, sId = sectionId, dVal = date) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ date: dVal });
    if (cId && sId) {
      params.set("class_id", cId);
      params.set("section_id", sId);
    }
    const res = await fetch(`/api/teacher/attendance?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to load attendance.");
      setLoading(false);
      return;
    }

    const assigned: AssignedSection[] = data.assignedSections ?? [];
    setSections(assigned);
    setCanEdit(Boolean(data.canEdit));

    if ((!cId || !sId) && assigned.length > 0) {
      const first = assigned[0];
      setClassId(first.class_id);
      setSectionId(first.section_id);
      setLoading(false);
      return;
    }

    setRows(data.rows ?? []);
    setAlreadySubmitted(Boolean(data.alreadySubmitted));
    setLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadAttendance());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, sectionId, date]);

  const uniqueClasses = Array.from(
    new Map(sections.map((s) => [s.class_id, { id: s.class_id, name: s.class_name }])).values()
  );

  const locked = alreadySubmitted && !canEdit;

  function setAll(status: "PRESENT" | "ABSENT") {
    if (locked) return;
    setRows((prev) => prev.map((r) => ({ ...r, status })));
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const method = alreadySubmitted ? "PATCH" : "POST";
      const res = await fetch("/api/teacher/attendance", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: classId,
          section_id: sectionId,
          date,
          records: rows.map((r) => ({ student_id: r.student_id, status: r.status })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save attendance.");
        return;
      }
      invalidateCache("/api/teacher/");
      invalidateCache("/api/admin/");
      setFeedback(
        alreadySubmitted
          ? "Attendance updated successfully."
          : "Attendance saved successfully!"
      );
      await loadAttendance(classId, sectionId, date);
    } finally {
      setSaving(false);
    }
  }

  const presentCount = rows.filter((r) => r.status === "PRESENT").length;
  const absentCount = rows.filter((r) => r.status === "ABSENT").length;

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1f4b]">
          Student Attendance Marking
        </h1>
        <p className="text-sm text-slate-500">
          Select your assigned class, section, and date to mark or view attendance.
        </p>
      </div>

      {/* Selector Bar */}
      <div className="bg-white rounded-2xl border border-[#e4e9f2] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5 shadow-xs">
        <div>
          <label className="text-xs font-bold uppercase text-slate-500">1. Class</label>
          <select
            value={classId}
            onChange={(e) => {
              const nextClass = e.target.value;
              setClassId(nextClass);
              const firstSec = sections.find((s) => s.class_id === nextClass);
              setSectionId(firstSec?.section_id ?? "");
            }}
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
          >
            {uniqueClasses.length === 0 && <option value="">No Assigned Classes</option>}
            {uniqueClasses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-bold uppercase text-slate-500">2. Section</label>
          <select
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
          >
            {sections
              .filter((s) => s.class_id === classId)
              .map((s) => (
                <option key={s.section_id} value={s.section_id}>
                  Section {s.section_name}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-bold uppercase text-slate-500">3. Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
          />
        </div>
      </div>

      {/* Status Banners */}
      {alreadySubmitted && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
            canEdit
              ? "bg-blue-50 border-blue-200 text-[#0b1f4b]"
              : "bg-amber-50 border-amber-300 text-amber-900"
          }`}
        >
          <div className="flex items-center gap-2.5 text-sm font-bold">
            {canEdit ? (
              <CheckCheck className="w-5 h-5 text-[#1450c8] shrink-0" />
            ) : (
              <Lock className="w-5 h-5 text-amber-700 shrink-0" />
            )}
            <span>
              Attendance Already Submitted{" "}
              {canEdit
                ? "(Admin has permitted editing for this record)"
                : "— View-only mode (contact Admin to request edits)"}
            </span>
          </div>
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm font-bold">
          {feedback}
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold">
          {error}
        </div>
      )}

      {/* Summary & Bulk Actions */}
      {rows.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#e4e9f2] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-sm">
            <span className="font-bold text-[#0b1f4b]">Total: {rows.length}</span>
            <span className="font-bold text-green-700">Present: {presentCount}</span>
            <span className="font-bold text-red-600">Absent: {absentCount}</span>
          </div>

          {!locked && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAll("PRESENT")}
                className="px-3.5 py-2 rounded-xl bg-green-50 hover:bg-green-100 text-green-800 text-xs font-bold border border-green-200 cursor-pointer"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => setConfirmAllAbsent(true)}
                className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold border border-red-200 cursor-pointer"
              >
                Mark All Absent
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="px-5 py-2 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4 text-[#f5b400]" />
                {saving
                  ? "Saving..."
                  : alreadySubmitted
                  ? "Update Attendance"
                  : "Save Attendance"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Attendance Student List */}
      <div className="bg-white rounded-2xl border border-[#e4e9f2] shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading student roster...</p>
        ) : rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No students found in this class/section.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            <div className="hidden sm:grid sm:grid-cols-12 bg-slate-50 px-5 py-3 text-xs font-bold uppercase text-slate-500">
              <div className="col-span-2">Roll Number</div>
              <div className="col-span-6">Student Name</div>
              <div className="col-span-4 text-right">Attendance Status</div>
            </div>
            {rows.map((r) => (
              <div
                key={r.student_id}
                className={`px-4 sm:px-5 py-3.5 flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-3 ${
                  r.status === "ABSENT" ? "bg-red-50/40" : ""
                }`}
              >
                <div className="sm:col-span-2 font-mono text-sm font-extrabold text-[#0b1f4b]">
                  #{r.roll_number}
                </div>
                <div className="sm:col-span-6">
                  <p className="font-bold text-[#0b1f4b]">{r.full_name}</p>
                  <p className="text-xs text-slate-500">S/o {r.father_name}</p>
                </div>
                <div className="sm:col-span-4 flex sm:justify-end gap-2">
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      setRows((prev) =>
                        prev.map((item) =>
                          item.student_id === r.student_id
                            ? { ...item, status: "PRESENT" }
                            : item
                        )
                      )
                    }
                    className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                      r.status === "PRESENT"
                        ? "bg-green-600 text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-green-50"
                    } ${locked ? "opacity-80 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    PRESENT
                  </button>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      setRows((prev) =>
                        prev.map((item) =>
                          item.student_id === r.student_id
                            ? { ...item, status: "ABSENT" }
                            : item
                        )
                      )
                    }
                    className={`flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                      r.status === "ABSENT"
                        ? "bg-red-600 text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-red-50"
                    } ${locked ? "opacity-80 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <XCircle className="w-4 h-4" />
                    ABSENT
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Dialog for Mark All Absent */}
      {confirmAllAbsent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-extrabold">Confirm Mark All Absent</h3>
            </div>
            <p className="text-sm text-slate-600">
              Are you sure you want to mark all {rows.length} students in this class as{" "}
              <strong>ABSENT</strong> for {date}?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmAllAbsent(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setAll("ABSENT");
                  setConfirmAllAbsent(false);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-bold"
              >
                Yes, Mark All Absent
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TeacherAttendancePage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-slate-500">Loading...</p>}>
      <AttendanceMarkingInner />
    </Suspense>
  );
}
