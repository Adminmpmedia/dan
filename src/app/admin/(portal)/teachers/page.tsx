"use client";

import React, { useEffect, useState } from "react";
import {
  UserPlus,
  KeyRound,
  Trash2,
  Edit3,
  Power,
  Eye,
  RefreshCw,
  X,
  Search,
} from "lucide-react";
import { fetchWithCache, getCachedData, invalidateCache } from "@/lib/utils/fastFetch";

interface TeacherItem {
  id: string;
  profile_id: string;
  employee_code: string | null;
  qualification: string | null;
  subjects_list: string[];
  is_active: boolean;
  can_edit_attendance: boolean;
  profiles: {
    id: string;
    full_name: string;
    username: string;
    mobile_number: string;
    email: string | null;
    status: string;
  };
  teacher_class_assignments: {
    id: string;
    class_id: string;
    section_id: string;
    subject_id: string | null;
    is_class_teacher: boolean;
    classes: { id: string; name: string } | null;
    sections: { id: string; name: string } | null;
    subjects: { id: string; name: string } | null;
  }[];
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
interface SubjectItem {
  id: string;
  name: string;
}

export default function AdminTeachersPage() {
  const cachedT = getCachedData<{ teachers: TeacherItem[] }>("/api/admin/teachers");
  const cachedA = getCachedData<{
    classes: ClassItem[];
    sections: SectionItem[];
    subjects: SubjectItem[];
  }>("/api/admin/academics");
  const [teachers, setTeachers] = useState<TeacherItem[]>(cachedT?.teachers ?? []);
  const [classes, setClasses] = useState<ClassItem[]>(cachedA?.classes ?? []);
  const [sections, setSections] = useState<SectionItem[]>(cachedA?.sections ?? []);
  const [subjects, setSubjects] = useState<SubjectItem[]>(cachedA?.subjects ?? []);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(!cachedT);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherItem | null>(null);
  const [form, setForm] = useState({
    full_name: "",
    mobile_number: "",
    username: "",
    email: "",
    password: "",
    employee_code: "",
    qualification: "",
    subjects_text: "",
    can_edit_attendance: false,
  });
  const [assignments, setAssignments] = useState<
    { class_id: string; section_id: string; subject_id: string; is_class_teacher: boolean }[]
  >([]);

  // Reset Password Modal
  const [pwTarget, setPwTarget] = useState<TeacherItem | null>(null);
  const [newPassword, setNewPassword] = useState("");

  // Profile View Modal
  const [viewData, setViewData] = useState<{
    teacher: TeacherItem;
    attendance: { id: string; attendance_date: string; status: string; check_in_time: string | null }[];
  } | null>(null);

  async function loadAll(force = false) {
    const [tData, aData] = await Promise.all([
      fetchWithCache<{ teachers: TeacherItem[] }>("/api/admin/teachers", {
        force,
        freshWindowMs: 15000,
      }),
      fetchWithCache<{
        classes: ClassItem[];
        sections: SectionItem[];
        subjects: SubjectItem[];
      }>("/api/admin/academics", { force, freshWindowMs: 25000 }),
    ]);
    setTeachers(tData.teachers ?? []);
    setClasses(aData.classes ?? []);
    setSections(aData.sections ?? []);
    setSubjects(aData.subjects ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadAll(false));
  }, []);

  function generateTempPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#";
    let pw = "Dav@";
    for (let i = 0; i < 6; i++) pw += chars[Math.floor(Math.random() * chars.length)];
    return pw;
  }

  function openAddModal() {
    setEditing(null);
    setError("");
    setForm({
      full_name: "",
      mobile_number: "",
      username: "",
      email: "",
      password: generateTempPassword(),
      employee_code: "",
      qualification: "",
      subjects_text: "",
      can_edit_attendance: false,
    });
    setAssignments([]);
    setModalOpen(true);
  }

  function openEditModal(t: TeacherItem) {
    setEditing(t);
    setError("");
    setForm({
      full_name: t.profiles.full_name,
      mobile_number: t.profiles.mobile_number,
      username: t.profiles.username,
      email: t.profiles.email ?? "",
      password: "",
      employee_code: t.employee_code ?? "",
      qualification: t.qualification ?? "",
      subjects_text: (t.subjects_list ?? []).join(", "),
      can_edit_attendance: t.can_edit_attendance,
    });
    setAssignments(
      (t.teacher_class_assignments ?? []).map((a) => ({
        class_id: a.class_id,
        section_id: a.section_id,
        subject_id: a.subject_id ?? "",
        is_class_teacher: a.is_class_teacher,
      }))
    );
    setModalOpen(true);
  }

  async function handleSaveTeacher(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFeedback("");
    const subjectsList = form.subjects_text
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      full_name: form.full_name,
      mobile_number: form.mobile_number,
      username: form.username,
      email: form.email,
      password: form.password,
      employee_code: form.employee_code,
      qualification: form.qualification,
      subjects_list: subjectsList,
      can_edit_attendance: form.can_edit_attendance,
      assignments: assignments.filter((a) => a.class_id && a.section_id),
    };

    const res = await fetch(
      editing ? `/api/admin/teachers/${editing.id}` : "/api/admin/teachers",
      {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save teacher.");
      return;
    }
    setModalOpen(false);
    invalidateCache("/api/admin/");
    setFeedback(
      editing
        ? "Teacher information updated."
        : `Teacher "${form.full_name}" added. Credentials: @${form.username} / ${form.password}`
    );
    await loadAll(true);
  }

  async function toggleActive(t: TeacherItem) {
    setTeachers((prev) =>
      prev.map((item) => (item.id === t.id ? { ...item, is_active: !t.is_active } : item))
    );
    const res = await fetch(`/api/admin/teachers/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !t.is_active }),
    });
    if (res.ok) {
      invalidateCache("/api/admin/");
      setFeedback(`${t.profiles.full_name} is now ${!t.is_active ? "Active" : "Deactivated"}.`);
      await loadAll(true);
    } else {
      await loadAll(true);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwTarget) return;
    const res = await fetch(`/api/admin/teachers/${pwTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_password", new_password: newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Reset failed.");
      return;
    }
    setFeedback(`Password reset for @${pwTarget.profiles.username}.`);
    setPwTarget(null);
    setNewPassword("");
  }

  async function handleDelete(t: TeacherItem) {
    if (!confirm(`Permanently delete teacher ${t.profiles.full_name} (@${t.profiles.username})?`)) {
      return;
    }
    setTeachers((prev) => prev.filter((item) => item.id !== t.id));
    const res = await fetch(`/api/admin/teachers/${t.id}`, { method: "DELETE" });
    if (res.ok) {
      invalidateCache("/api/admin/");
      setFeedback(`Deleted teacher ${t.profiles.full_name}.`);
      await loadAll(true);
    } else {
      await loadAll(true);
    }
  }

  async function openProfile(t: TeacherItem) {
    const res = await fetch(`/api/admin/teachers/${t.id}`);
    if (res.ok) {
      const data = await res.json();
      setViewData(data);
    }
  }

  const filtered = teachers.filter((t) => {
    const q = search.toLowerCase();
    return (
      !q ||
      t.profiles?.full_name.toLowerCase().includes(q) ||
      t.profiles?.username.toLowerCase().includes(q) ||
      t.profiles?.mobile_number.includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0b1f4b]">Teacher Management</h2>
          <p className="text-sm text-slate-500">
            Create teacher accounts, assign classes & subjects, reset passwords, and control permissions.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white font-bold text-sm shadow-sm cursor-pointer self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4 text-[#f5b400]" />
          Add New Teacher
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm font-semibold">
          {feedback}
        </div>
      )}

      <div className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-[#e4e9f2]">
        <Search className="w-4 h-4 text-slate-400 ml-1" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search teachers by name, username, or mobile..."
          className="flex-1 text-sm focus:outline-none"
        />
      </div>

      <div className="bg-white rounded-2xl border border-[#e4e9f2] shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading teachers...</p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No teachers found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Teacher</th>
                  <th className="px-4 py-3.5">Mobile</th>
                  <th className="px-4 py-3.5">Subjects & Classes</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Edit Att.</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#0b1f4b]">{t.profiles?.full_name}</p>
                      <p className="text-xs text-slate-500 font-mono">@{t.profiles?.username}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{t.profiles?.mobile_number}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(t.subjects_list ?? []).map((s) => (
                          <span
                            key={s}
                            className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[11px] font-semibold"
                          >
                            {s}
                          </span>
                        ))}
                        {(t.teacher_class_assignments ?? []).map((a) => (
                          <span
                            key={a.id}
                            className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1450c8] text-[11px] font-semibold"
                          >
                            {a.classes?.name}-{a.sections?.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          t.is_active
                            ? "bg-green-100 text-green-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {t.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold">
                      {t.can_edit_attendance ? (
                        <span className="text-green-700">Allowed</span>
                      ) : (
                        <span className="text-slate-400">Locked</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openProfile(t)}
                          title="View Profile & Attendance"
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(t)}
                          title="Edit Teacher"
                          className="p-1.5 rounded-lg hover:bg-blue-50 text-[#1450c8] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setPwTarget(t);
                            setNewPassword(generateTempPassword());
                          }}
                          title="Reset Password"
                          className="p-1.5 rounded-lg hover:bg-amber-50 text-amber-700 cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => toggleActive(t)}
                          title={t.is_active ? "Deactivate" : "Activate"}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(t)}
                          title="Delete Teacher"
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
        )}
      </div>

      {/* Add/Edit Teacher Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-extrabold text-[#0b1f4b]">
                {editing ? "Edit Teacher" : "Add New Teacher"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {error}
              </div>
            )}

            <form onSubmit={handleSaveTeacher} className="space-y-4">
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
                  <label className="text-xs font-bold text-slate-600">Username *</label>
                  <input
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Email (Optional)</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                {!editing && (
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-600">Temporary Password *</label>
                    <div className="mt-1 flex gap-2">
                      <input
                        required
                        minLength={8}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, password: generateTempPassword() })}
                        className="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold flex items-center gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Generate
                      </button>
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-xs font-bold text-slate-600">Qualification</label>
                  <input
                    value={form.qualification}
                    onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                    placeholder="M.Sc., B.Ed."
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Subjects (comma-separated)</label>
                  <input
                    value={form.subjects_text}
                    onChange={(e) => setForm({ ...form, subjects_text: e.target.value })}
                    placeholder="Mathematics, Physics"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.can_edit_attendance}
                  onChange={(e) => setForm({ ...form, can_edit_attendance: e.target.checked })}
                />
                Allow this teacher to edit previously submitted attendance
              </label>

              {/* Assign Classes & Sections */}
              <div className="border-t pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-500">
                    Class & Section Assignments
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAssignments((prev) => [
                        ...prev,
                        { class_id: "", section_id: "", subject_id: "", is_class_teacher: false },
                      ])
                    }
                    className="text-xs font-bold text-[#1450c8] hover:underline"
                  >
                    + Assign Class
                  </button>
                </div>
                {assignments.map((a, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center bg-slate-50 p-2 rounded-xl">
                    <select
                      value={a.class_id}
                      onChange={(e) => {
                        const next = [...assignments];
                        next[idx] = { ...a, class_id: e.target.value, section_id: "" };
                        setAssignments(next);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    >
                      <option value="">Select Class</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <select
                      value={a.section_id}
                      onChange={(e) => {
                        const next = [...assignments];
                        next[idx] = { ...a, section_id: e.target.value };
                        setAssignments(next);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    >
                      <option value="">Select Section</option>
                      {sections
                        .filter((s) => s.class_id === a.class_id)
                        .map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                    </select>
                    <select
                      value={a.subject_id}
                      onChange={(e) => {
                        const next = [...assignments];
                        next[idx] = { ...a, subject_id: e.target.value };
                        setAssignments(next);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                    >
                      <option value="">Subject (Optional)</option>
                      {subjects.map((sub) => (
                        <option key={sub.id} value={sub.id}>{sub.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setAssignments(assignments.filter((_, i) => i !== idx))}
                      className="text-xs font-bold text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                ))}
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
                  {editing ? "Save Changes" : "Create Teacher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {pwTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleResetPassword} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-[#0b1f4b]">
              Reset Password: {pwTarget.profiles.full_name}
            </h3>
            <div>
              <label className="text-xs font-bold text-slate-600">New Password (min 8 chars)</label>
              <input
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPwTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0b1f4b] text-white text-sm font-bold">
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* View Teacher Profile & Attendance Modal */}
      {viewData && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#0b1f4b]">
                  {viewData.teacher.profiles.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  @{viewData.teacher.profiles.username} · {viewData.teacher.profiles.mobile_number}
                </p>
              </div>
              <button onClick={() => setViewData(null)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs space-y-1 text-slate-600">
              <p><strong>Qualification:</strong> {viewData.teacher.qualification || "—"}</p>
              <p><strong>Subjects:</strong> {(viewData.teacher.subjects_list ?? []).join(", ") || "—"}</p>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Recent Teacher Attendance
              </h4>
              {viewData.attendance.length === 0 ? (
                <p className="text-xs text-slate-400">No attendance records yet.</p>
              ) : (
                <div className="max-h-48 overflow-y-auto divide-y text-xs">
                  {viewData.attendance.map((a) => (
                    <div key={a.id} className="py-2 flex justify-between">
                      <span>{a.attendance_date}</span>
                      <span className="font-bold">{a.status}</span>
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
