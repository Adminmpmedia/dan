"use client";

import React, { useEffect, useState } from "react";
import {
  UserPlus,
  Search,
  Upload,
  Edit3,
  Trash2,
  Eye,
  X,
  Download,
} from "lucide-react";
import { exportToExcel, parseSpreadsheetFile } from "@/lib/utils/export";
import { fetchWithCache, getCachedData, invalidateCache } from "@/lib/utils/fastFetch";

interface StudentRow {
  id: string;
  full_name: string;
  father_name: string;
  mother_name: string;
  mobile_number: string;
  roll_number: string;
  admission_number: string;
  class_id: string;
  section_id: string;
  date_of_birth: string | null;
  address: string | null;
  photo_url: string | null;
  classes: { id: string; name: string } | null;
  sections: { id: string; name: string } | null;
}

interface ClassItem {
  id: string;
  name: string;
}
interface SectionItem {
  id: string;
  class_id: string;
  name: string;
}

export default function AdminStudentsPage() {
  const cachedStudentsInit = getCachedData<{ students: StudentRow[] }>("/api/admin/students");
  const cachedAcademicsInit = getCachedData<{ classes: ClassItem[]; sections: SectionItem[] }>(
    "/api/admin/academics"
  );
  const [students, setStudents] = useState<StudentRow[]>(cachedStudentsInit?.students ?? []);
  const [classes, setClasses] = useState<ClassItem[]>(cachedAcademicsInit?.classes ?? []);
  const [sections, setSections] = useState<SectionItem[]>(cachedAcademicsInit?.sections ?? []);
  const [filterClass, setFilterClass] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(!cachedStudentsInit);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  // Add/Edit Student Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [form, setForm] = useState({
    full_name: "",
    father_name: "",
    mother_name: "",
    mobile_number: "",
    roll_number: "",
    admission_number: "",
    class_id: "",
    section_id: "",
    date_of_birth: "",
    address: "",
    photo_url: "",
  });

  // Import CSV/Excel Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<Record<string, string>[]>([]);
  const [importClassId, setImportClassId] = useState("");
  const [importSectionId, setImportSectionId] = useState("");

  // Profile Modal
  const [profileData, setProfileData] = useState<{
    student: StudentRow;
    attendanceHistory: { id: string; attendance_date: string; status: string }[];
  } | null>(null);

  async function loadAcademics() {
    const data = await fetchWithCache<{ classes: ClassItem[]; sections: SectionItem[] }>(
      "/api/admin/academics",
      { freshWindowMs: 25000 }
    );
    setClasses(data.classes ?? []);
    setSections(data.sections ?? []);
  }

  async function loadStudents(force = false) {
    const params = new URLSearchParams();
    if (filterClass) params.set("class_id", filterClass);
    if (filterSection) params.set("section_id", filterSection);
    const qs = params.toString();
    const url = qs ? `/api/admin/students?${qs}` : "/api/admin/students";
    const cached = getCachedData<{ students: StudentRow[] }>(url);
    if (cached && !force) {
      setStudents(cached.students ?? []);
      setLoading(false);
    }
    const data = await fetchWithCache<{ students: StudentRow[] }>(url, {
      force,
      freshWindowMs: 10000,
    });
    setStudents(data.students ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadAcademics());
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadStudents());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterClass, filterSection]);

  function openAdd() {
    setEditing(null);
    setError("");
    setForm({
      full_name: "",
      father_name: "",
      mother_name: "",
      mobile_number: "",
      roll_number: "",
      admission_number: "",
      class_id: filterClass || classes[0]?.id || "",
      section_id: filterSection || "",
      date_of_birth: "",
      address: "",
      photo_url: "",
    });
    setModalOpen(true);
  }

  function openEdit(s: StudentRow) {
    setEditing(s);
    setError("");
    setForm({
      full_name: s.full_name,
      father_name: s.father_name,
      mother_name: s.mother_name,
      mobile_number: s.mobile_number,
      roll_number: s.roll_number,
      admission_number: s.admission_number,
      class_id: s.class_id,
      section_id: s.section_id,
      date_of_birth: s.date_of_birth ?? "",
      address: s.address ?? "",
      photo_url: s.photo_url ?? "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFeedback("");
    const res = await fetch(
      editing ? `/api/admin/students/${editing.id}` : "/api/admin/students",
      {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save student.");
      return;
    }
    setModalOpen(false);
    invalidateCache("/api/admin/");
    setFeedback(editing ? "Student record updated." : "New student added.");
    await loadStudents(true);
  }

  async function handleDelete(s: StudentRow) {
    if (!confirm(`Delete student ${s.full_name} (Roll ${s.roll_number})?`)) return;
    setStudents((prev) => prev.filter((item) => item.id !== s.id));
    const res = await fetch(`/api/admin/students/${s.id}`, { method: "DELETE" });
    if (res.ok) {
      invalidateCache("/api/admin/");
      setFeedback(`Deleted ${s.full_name}.`);
      await loadStudents(true);
    } else {
      await loadStudents(true);
    }
  }

  async function viewProfile(s: StudentRow) {
    const res = await fetch(`/api/admin/students/${s.id}`);
    if (res.ok) {
      setProfileData(await res.json());
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await parseSpreadsheetFile(file);
    setImportRows(parsed);
  }

  async function handleImportSubmit() {
    setError("");
    const res = await fetch("/api/admin/students/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rows: importRows,
        class_id: importClassId,
        section_id: importSectionId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Import failed.");
      return;
    }
    setImportOpen(false);
    setImportRows([]);
    invalidateCache("/api/admin/");
    setFeedback(`Imported ${data.imported} students (${data.skipped} skipped).`);
    await loadStudents(true);
  }

  function downloadSampleTemplate() {
    exportToExcel(
      "dav-student-import-template",
      "Students",
      [
        { header: "full_name", key: "full_name" },
        { header: "father_name", key: "father_name" },
        { header: "mother_name", key: "mother_name" },
        { header: "mobile_number", key: "mobile_number" },
        { header: "roll_number", key: "roll_number" },
        { header: "admission_number", key: "admission_number" },
        { header: "class", key: "class" },
        { header: "section", key: "section" },
        { header: "date_of_birth", key: "date_of_birth" },
        { header: "address", key: "address" },
      ],
      [
        {
          full_name: "Arjun Yadav",
          father_name: "Ramesh Yadav",
          mother_name: "Sunita Devi",
          mobile_number: "9876543210",
          roll_number: "101",
          admission_number: "DAV-2026-101",
          class: classes[0]?.name ?? "Class 10",
          section: "A",
          date_of_birth: "2010-05-14",
          address: "Muzaffarnagar, UP",
        },
      ]
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0b1f4b]">Student Management</h2>
          <p className="text-sm text-slate-500">
            Add, search, filter, import via CSV/Excel, and view student attendance profiles.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => {
              setError("");
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0b1f4b] font-bold text-sm cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#1450c8]" />
            Import CSV/Excel
          </button>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white font-bold text-sm shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#f5b400]" />
            Add Student
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm font-semibold">
          {feedback}
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-white p-3.5 rounded-2xl border border-[#e4e9f2]">
        <div className="sm:col-span-2 flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void loadStudents(true)}
            placeholder="Search by student name, roll no, or admission no..."
            className="flex-1 text-sm focus:outline-none"
          />
          <button
            onClick={() => void loadStudents(true)}
            className="text-xs font-bold text-[#1450c8] px-2 py-1 rounded-lg bg-blue-50 cursor-pointer"
          >
            Refresh
          </button>
        </div>
        <select
          value={filterClass}
          onChange={(e) => {
            setFilterClass(e.target.value);
            setFilterSection("");
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
        >
          <option value="">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={filterSection}
          onChange={(e) => setFilterSection(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
        >
          <option value="">All Sections</option>
          {sections
            .filter((s) => !filterClass || s.class_id === filterClass)
            .map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
        </select>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-2xl border border-[#e4e9f2] shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading students...</p>
        ) : (() => {
          const q = search.trim().toLowerCase();
          const displayedStudents = q
            ? students.filter(
                (s) =>
                  s.full_name.toLowerCase().includes(q) ||
                  s.roll_number.toLowerCase().includes(q) ||
                  s.admission_number.toLowerCase().includes(q)
              )
            : students;

          if (displayedStudents.length === 0) {
            return (
              <p className="p-8 text-center text-sm text-slate-500">
                No students found matching your filter.
              </p>
            );
          }

          return (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5">Roll No.</th>
                    <th className="px-4 py-3.5">Student Name</th>
                    <th className="px-4 py-3.5">Father&apos;s Name</th>
                    <th className="px-4 py-3.5">Class / Sec</th>
                    <th className="px-4 py-3.5">Admission No.</th>
                    <th className="px-4 py-3.5">Mobile</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-bold text-[#0b1f4b]">{s.roll_number}</td>
                      <td className="px-4 py-3 font-bold text-[#0b1f4b]">{s.full_name}</td>
                      <td className="px-4 py-3 text-slate-600">{s.father_name}</td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-[#1450c8] text-xs font-bold">
                          {s.classes?.name} - {s.sections?.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.admission_number}</td>
                      <td className="px-4 py-3 text-slate-600">{s.mobile_number}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => viewProfile(s)}
                            title="View Profile & Attendance"
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEdit(s)}
                            title="Edit Student"
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-[#1450c8] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(s)}
                            title="Delete Student"
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}
      </div>

      {/* Add/Edit Student Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-extrabold text-[#0b1f4b]">
                {editing ? "Edit Student" : "Add New Student"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {error}
              </div>
            )}
            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-600">Full Name *</label>
                  <input
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Mobile Number *</label>
                  <input
                    required
                    value={form.mobile_number}
                    onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Father&apos;s Name *</label>
                  <input
                    required
                    value={form.father_name}
                    onChange={(e) => setForm({ ...form, father_name: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Mother&apos;s Name *</label>
                  <input
                    required
                    value={form.mother_name}
                    onChange={(e) => setForm({ ...form, mother_name: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Roll Number *</label>
                  <input
                    required
                    value={form.roll_number}
                    onChange={(e) => setForm({ ...form, roll_number: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Admission Number *</label>
                  <input
                    required
                    value={form.admission_number}
                    onChange={(e) => setForm({ ...form, admission_number: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Class *</label>
                  <select
                    required
                    value={form.class_id}
                    onChange={(e) => setForm({ ...form, class_id: e.target.value, section_id: "" })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  >
                    <option value="">Select Class</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Section *</label>
                  <select
                    required
                    value={form.section_id}
                    onChange={(e) => setForm({ ...form, section_id: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  >
                    <option value="">Select Section</option>
                    {sections
                      .filter((s) => s.class_id === form.class_id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Date of Birth</label>
                  <input
                    type="date"
                    value={form.date_of_birth}
                    onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Photo URL (Optional)</label>
                  <input
                    value={form.photo_url}
                    onChange={(e) => setForm({ ...form, photo_url: e.target.value })}
                    placeholder="https://..."
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Address</label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0b1f4b] text-white text-sm font-bold cursor-pointer"
                >
                  {editing ? "Update Student" : "Add Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV/Excel Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-extrabold text-[#0b1f4b]">Import Students (CSV / Excel)</h3>
              <button onClick={() => setImportOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={downloadSampleTemplate}
              className="inline-flex items-center gap-2 text-xs font-bold text-[#1450c8] hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              Download Excel Import Template
            </button>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600">Default Class (if omitted in file)</label>
                <select
                  value={importClassId}
                  onChange={(e) => {
                    setImportClassId(e.target.value);
                    setImportSectionId("");
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  <option value="">Match by file column</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600">Default Section</label>
                <select
                  value={importSectionId}
                  onChange={(e) => setImportSectionId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  <option value="">Match by file column</option>
                  {sections
                    .filter((s) => s.class_id === importClassId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                </select>
              </div>
            </div>

            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileSelect}
              className="w-full text-sm border border-dashed border-slate-300 rounded-xl p-4"
            />

            {importRows.length > 0 && (
              <p className="text-xs font-bold text-green-700">
                Parsed {importRows.length} student row(s) ready for import.
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setImportOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                disabled={importRows.length === 0}
                onClick={handleImportSubmit}
                className="px-5 py-2 rounded-xl bg-[#0b1f4b] text-white text-sm font-bold disabled:opacity-50"
              >
                Import {importRows.length} Rows
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Individual Student Profile Modal */}
      {profileData && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#0b1f4b]">
                  {profileData.student.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Roll #{profileData.student.roll_number} · Adm #{profileData.student.admission_number} ·{" "}
                  {profileData.student.classes?.name}-{profileData.student.sections?.name}
                </p>
              </div>
              <button onClick={() => setProfileData(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl">
              <p><strong>Father:</strong> {profileData.student.father_name}</p>
              <p><strong>Mother:</strong> {profileData.student.mother_name}</p>
              <p><strong>Mobile:</strong> {profileData.student.mobile_number}</p>
              <p><strong>DOB:</strong> {profileData.student.date_of_birth || "—"}</p>
              <p className="col-span-2"><strong>Address:</strong> {profileData.student.address || "—"}</p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Attendance History (Last 60 Records)
              </h4>
              {profileData.attendanceHistory.length === 0 ? (
                <p className="text-xs text-slate-400">No attendance recorded yet.</p>
              ) : (
                <div className="max-h-48 overflow-y-auto divide-y text-xs">
                  {profileData.attendanceHistory.map((h) => (
                    <div key={h.id} className="py-2 flex justify-between">
                      <span>{h.attendance_date}</span>
                      <span
                        className={`font-bold ${
                          h.status === "PRESENT" ? "text-green-600" : "text-red-600"
                        }`}
                      >
                        {h.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
