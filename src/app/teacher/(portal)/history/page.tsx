"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { History } from "lucide-react";

interface HistoryItem {
  date: string;
  class_id: string;
  section_id: string;
  class_name: string;
  section_name: string;
  present: number;
  absent: number;
  total: number;
}

export default function TeacherHistoryPage() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/teacher/dashboard")
      .then((r) => r.json())
      .then((d) => setHistory(d.recentHistory ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1f4b]">Attendance History</h1>
        <p className="text-sm text-slate-500">
          Review previous attendance submissions for your assigned classes.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[#e4e9f2] shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading history...</p>
        ) : history.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <History className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">No attendance logs recorded yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Class & Section</th>
                  <th className="px-4 py-3">Present</th>
                  <th className="px-4 py-3">Absent</th>
                  <th className="px-4 py-3">Rate</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => {
                  const pct = h.total > 0 ? Math.round((h.present / h.total) * 1000) / 10 : 0;
                  return (
                    <tr key={`${h.date}-${h.class_id}-${h.section_id}`}>
                      <td className="px-4 py-3 font-semibold">{h.date}</td>
                      <td className="px-4 py-3 font-bold text-[#0b1f4b]">
                        {h.class_name} — {h.section_name}
                      </td>
                      <td className="px-4 py-3 font-bold text-green-700">{h.present}</td>
                      <td className="px-4 py-3 font-bold text-red-600">{h.absent}</td>
                      <td className="px-4 py-3 font-bold">{pct}%</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/teacher/attendance?class_id=${h.class_id}&section_id=${h.section_id}&date=${h.date}`}
                          className="text-xs font-bold text-[#1450c8] hover:underline"
                        >
                          View Sheet →
                        </Link>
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
