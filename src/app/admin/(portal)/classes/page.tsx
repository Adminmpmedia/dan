"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, Plus, Trash2, ArrowUpRight, Users } from "lucide-react";

interface SessionItem {
  id: string;
  name: string;
  is_current: boolean;
}
interface ClassItem {
  id: string;
  name: string;
  numeric_order: number;
  academic_session_id: string;
}
interface SectionItem {
  id: string;
  class_id: string;
  name: string;
  capacity: number;
  class_teacher_id: string | null;
  teachers: { id: string; profiles: { full_name: string } | null } | null;
}
interface SubjectItem {
  id: string;
  name: string;
  code: string | null;
  class_id: string | null;
  classes: { name: string } | null;
}
interface TeacherItem {
  id: string;
  profiles: { full_name: string; username: string } | null;
}
interface StudentItem {
  id: string;
  full_name: string;
  roll_number: string;
  admission_number: string;
}

export default function AdminClassesPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  // Forms
  const [className, setClassName] = useState("");
  const [classOrder, setClassOrder] = useState(1);
  const [secClassId, setSecClassId] = useState("");
  const [secName, setSecName] = useState("");
  const [secTeacherId, setSecTeacherId] = useState("");
  const [subName, setSubName] = useState("");
  const [subCode, setSubCode] = useState("");
  const [subClassId, setSubClassId] = useState("");

  // Class-wise student list & promotion
  const [viewClassId, setViewClassId] = useState("");
  const [viewSectionId, setViewSectionId] = useState("");
  const [classStudents, setClassStudents] = useState<StudentItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [promoClassId, setPromoClassId] = useState("");
  const [promoSectionId, setPromoSectionId] = useState("");
  const [promoSessionId, setPromoSessionId] = useState("");

  async function loadAll() {
    const res = await fetch("/api/admin/academics");
    const d = await res.json();
    setSessions(d.sessions ?? []);
    setClasses(d.classes ?? []);
    setSections(d.sections ?? []);
    setSubjects(d.subjects ?? []);
    setTeachers(d.teachers ?? []);
    if (!promoSessionId && d.sessions?.length) {
      setPromoSessionId(d.sessions[0].id);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadAll());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!viewClassId) {
      void Promise.resolve().then(() => setClassStudents([]));
      return;
    }
    const p = new URLSearchParams({ class_id: viewClassId });
    if (viewSectionId) p.set("section_id", viewSectionId);
    fetch(`/api/admin/students?${p.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setClassStudents(d.students ?? []);
        setSelectedIds([]);
      });
  }, [viewClassId, viewSectionId]);

  async function postAcademic(payload: Record<string, unknown>, msg: string) {
    setError("");
    setFeedback("");
    const res = await fetch("/api/admin/academics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Operation failed.");
      return false;
    }
    setFeedback(msg);
    await loadAll();
    return true;
  }

  async function deleteItem(kind: string, id: string) {
    const res = await fetch(`/api/admin/academics?kind=${kind}&id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setFeedback("Item removed.");
      await loadAll();
    }
  }

  async function assignClassTeacher(sectionId: string, teacherId: string) {
    const res = await fetch("/api/admin/academics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "section_teacher",
        section_id: sectionId,
        class_teacher_id: teacherId || null,
      }),
    });
    if (res.ok) {
      setFeedback("Class teacher updated.");
      await loadAll();
    }
  }

  async function handlePromote() {
    setError("");
    setFeedback("");
    const res = await fetch("/api/admin/students/promote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student_ids: selectedIds,
        target_class_id: promoClassId,
        target_section_id: promoSectionId,
        target_session_id: promoSessionId,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Promotion failed.");
      return;
    }
    setFeedback(`Promoted ${d.count} student(s) successfully.`);
    setSelectedIds([]);
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h2 className="text-xl font-extrabold text-[#0b1f4b]">
          Classes, Sections & Subjects
        </h2>
        <p className="text-sm text-slate-500">
          Configure classes, sections, class teachers, subjects, and promote students between sessions.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm font-semibold">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
          {error}
        </div>
      )}

      {/* Creation Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Create Class */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await postAcademic(
                { kind: "class", name: className, numeric_order: classOrder },
                `Class "${className}" created.`
              )
            ) {
              setClassName("");
            }
          }}
          className="bg-white rounded-2xl border border-[#e4e9f2] p-5 space-y-3"
        >
          <h3 className="text-sm font-extrabold text-[#0b1f4b] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#1450c8]" />
            Create Class
          </h3>
          <input
            required
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="e.g. Class 10"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="number"
            value={classOrder}
            onChange={(e) => setClassOrder(Number(e.target.value))}
            placeholder="Order (e.g. 10)"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <button className="w-full py-2.5 rounded-xl bg-[#0b1f4b] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4 text-[#f5b400]" /> Add Class
          </button>
        </form>

        {/* Create Section */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await postAcademic(
                {
                  kind: "section",
                  class_id: secClassId,
                  name: secName,
                  class_teacher_id: secTeacherId || null,
                },
                `Section "${secName.toUpperCase()}" created.`
              )
            ) {
              setSecName("");
            }
          }}
          className="bg-white rounded-2xl border border-[#e4e9f2] p-5 space-y-3"
        >
          <h3 className="text-sm font-extrabold text-[#0b1f4b]">Create Section</h3>
          <select
            required
            value={secClassId}
            onChange={(e) => setSecClassId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          >
            <option value="">Select Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              value={secName}
              onChange={(e) => setSecName(e.target.value)}
              placeholder="Section (e.g. A)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <select
              value={secTeacherId}
              onChange={(e) => setSecTeacherId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="">Class Teacher</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.profiles?.full_name}</option>
              ))}
            </select>
          </div>
          <button className="w-full py-2.5 rounded-xl bg-[#1450c8] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Add Section
          </button>
        </form>

        {/* Create Subject */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await postAcademic(
                {
                  kind: "subject",
                  name: subName,
                  code: subCode || null,
                  class_id: subClassId || null,
                },
                `Subject "${subName}" added.`
              )
            ) {
              setSubName("");
              setSubCode("");
            }
          }}
          className="bg-white rounded-2xl border border-[#e4e9f2] p-5 space-y-3"
        >
          <h3 className="text-sm font-extrabold text-[#0b1f4b]">Add Subject</h3>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Subject Name"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              value={subCode}
              onChange={(e) => setSubCode(e.target.value)}
              placeholder="Code (MATH10)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <select
            value={subClassId}
            onChange={(e) => setSubClassId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          >
            <option value="">All Classes / General</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button className="w-full py-2.5 rounded-xl bg-[#0b1f4b] text-[#f5b400] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Add Subject
          </button>
        </form>
      </div>

      {/* Existing Classes & Sections Grid */}
      <div className="bg-white rounded-2xl border border-[#e4e9f2] p-5 space-y-4">
        <h3 className="text-base font-extrabold text-[#0b1f4b]">
          Classes, Sections & Class Teachers
        </h3>
        {classes.length === 0 ? (
          <p className="text-sm text-slate-500">No classes created yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {classes.map((cls) => {
              const clsSections = sections.filter((s) => s.class_id === cls.id);
              return (
                <div key={cls.id} className="border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-[#0b1f4b]">{cls.name}</h4>
                    <button
                      onClick={() => deleteItem("class", cls.id)}
                      className="text-red-500 hover:text-red-700 p-1"
                      title="Delete Class"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {clsSections.length === 0 ? (
                    <p className="text-xs text-slate-400">No sections yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {clsSections.map((sec) => (
                        <div
                          key={sec.id}
                          className="flex items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-xl text-xs"
                        >
                          <span className="font-bold text-[#0b1f4b]">Section {sec.name}</span>
                          <select
                            value={sec.class_teacher_id ?? ""}
                            onChange={(e) => assignClassTeacher(sec.id, e.target.value)}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs max-w-[170px]"
                          >
                            <option value="">No Class Teacher</option>
                            {teachers.map((t) => (
                              <option key={t.id} value={t.id}>{t.profiles?.full_name}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => deleteItem("section", sec.id)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Subjects List */}
      {subjects.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#e4e9f2] p-5">
          <h3 className="text-base font-extrabold text-[#0b1f4b] mb-3">Subjects Catalog</h3>
          <div className="flex flex-wrap gap-2">
            {subjects.map((sub) => (
              <div
                key={sub.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-[#0b1f4b]"
              >
                <span>{sub.name}</span>
                {sub.code && <span className="text-slate-400">({sub.code})</span>}
                {sub.classes?.name && (
                  <span className="text-[#1450c8]">· {sub.classes.name}</span>
                )}
                <button
                  onClick={() => deleteItem("subject", sub.id)}
                  className="text-red-500 hover:text-red-700"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Class-wise Student List & Promotion */}
      <div className="bg-white rounded-2xl border border-[#e4e9f2] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-base font-extrabold text-[#0b1f4b] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#1450c8]" />
            Class-wise Student List & Session Promotion
          </h3>
          <div className="flex flex-wrap gap-2">
            <select
              value={viewClassId}
              onChange={(e) => {
                setViewClassId(e.target.value);
                setViewSectionId("");
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="">Select Class to View</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={viewSectionId}
              onChange={(e) => setViewSectionId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="">All Sections</option>
              {sections
                .filter((s) => s.class_id === viewClassId)
                .map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
            </select>
          </div>
        </div>

        {classStudents.length > 0 && (
          <>
            <div className="overflow-x-auto border rounded-xl">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.length === classStudents.length}
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked ? classStudents.map((s) => s.id) : []
                          )
                        }
                      />
                    </th>
                    <th className="p-3">Roll No.</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Admission No.</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {classStudents.map((st) => (
                    <tr key={st.id}>
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(st.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, st.id]
                                : prev.filter((id) => id !== st.id)
                            )
                          }
                        />
                      </td>
                      <td className="p-3 font-mono font-bold">{st.roll_number}</td>
                      <td className="p-3 font-semibold text-[#0b1f4b]">{st.full_name}</td>
                      <td className="p-3 font-mono text-xs">{st.admission_number}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedIds.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold text-amber-900">
                  Promote {selectedIds.length} student(s) to:
                </span>
                <select
                  value={promoSessionId}
                  onChange={(e) => setPromoSessionId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                >
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <select
                  value={promoClassId}
                  onChange={(e) => {
                    setPromoClassId(e.target.value);
                    setPromoSectionId("");
                  }}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                >
                  <option value="">Target Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <select
                  value={promoSectionId}
                  onChange={(e) => setPromoSectionId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs"
                >
                  <option value="">Target Section</option>
                  {sections
                    .filter((s) => s.class_id === promoClassId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                </select>
                <button
                  onClick={handlePromote}
                  className="px-4 py-1.5 rounded-lg bg-[#0b1f4b] text-[#f5b400] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  Promote Selected
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
