"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Users } from "lucide-react";

interface StudentRow {
  id: string;
  full_name: string;
  father_name: string;
  roll_number: string;
  admission_number: string;
  mobile_number: string;
  classes: { id: string; name: string } | null;
  sections: { id: string; name: string } | null;
}

function TeacherStudentsInner() {
  const searchParams = useSearchParams();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const classId = searchParams.get("class_id") ?? "";
  const sectionId = searchParams.get("section_id") ?? "";

  async function loadStudents() {
    setLoading(true);
    const params = new URLSearchParams();
    if (classId) params.set("class_id", classId);
    if (sectionId) params.set("section_id", sectionId);
    if (search.trim()) params.set("search", search.trim());
    const res = await fetch(`/api/teacher/students?${params.toString()}`);
    const data = await res.json();
    setStudents(data.students ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadStudents());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, sectionId]);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1f4b]">My Assigned Students</h1>
        <p className="text-sm text-slate-500">
          View-only roster of students in your assigned classes and sections.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[#e4e9f2] p-3.5 flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400 ml-1" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && loadStudents()}
          placeholder="Search student by name or roll number..."
          className="flex-1 text-sm focus:outline-none"
        />
        <button
          onClick={loadStudents}
          className="px-4 py-1.5 rounded-xl bg-[#0b1f4b] text-[#f5b400] text-xs font-bold cursor-pointer"
        >
          Search
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#e4e9f2] shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading students...</p>
        ) : students.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">No assigned students match this filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Father&apos;s Name</th>
                  <th className="px-4 py-3">Class / Section</th>
                  <th className="px-4 py-3">Admission No.</th>
                  <th className="px-4 py-3">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-[#0b1f4b]">
                      {st.roll_number}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#0b1f4b]">{st.full_name}</td>
                    <td className="px-4 py-3 text-slate-600">{st.father_name}</td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-900 text-xs font-bold">
                        {st.classes?.name} - {st.sections?.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {st.admission_number}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{st.mobile_number}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TeacherStudentsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-slate-500">Loading...</p>}>
      <TeacherStudentsInner />
    </Suspense>
  );
}
