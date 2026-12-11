"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Clock, ShieldCheck } from "lucide-react";
import { fetchWithCache, getCachedData, invalidateCache } from "@/lib/utils/fastFetch";
import type { TeacherSignupRequest } from "@/lib/types/database";

export default function AdminApprovalsPage() {
  const cachedInit = getCachedData<{ requests: TeacherSignupRequest[] }>(
    "/api/admin/teacher-requests"
  );
  const [requests, setRequests] = useState<TeacherSignupRequest[]>(cachedInit?.requests ?? []);
  const [tab, setTab] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [loading, setLoading] = useState(!cachedInit);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<TeacherSignupRequest | null>(null);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");

  async function loadRequests(force = false) {
    const data = await fetchWithCache<{ requests: TeacherSignupRequest[] }>(
      "/api/admin/teacher-requests",
      { force }
    );
    setRequests(data.requests ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadRequests(true));
  }, []);

  async function handleDecision(id: string, decision: "APPROVE" | "REJECT", rejectionReason?: string) {
    setBusyId(id);
    setFeedback("");
    try {
      const res = await fetch(`/api/admin/teacher-requests/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, rejection_reason: rejectionReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Action failed.");
        return;
      }
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: decision === "APPROVE" ? "APPROVED" : "REJECTED",
                rejection_reason: rejectionReason ?? null,
              }
            : r
        )
      );
      invalidateCache("/api/admin/");
      setFeedback(
        decision === "APPROVE"
          ? "Teacher account approved and activated."
          : "Teacher registration request rejected."
      );
      setRejectTarget(null);
      setReason("");
      await loadRequests(true);
    } finally {
      setBusyId(null);
    }
  }

  const filtered = requests.filter((r) => r.status === tab);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0b1f4b]">
            Teacher Signup Approvals
          </h2>
          <p className="text-sm text-slate-500">
            Review teacher registration requests before granting access to the Teacher Panel.
          </p>
        </div>

        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1">
          {(["PENDING", "APPROVED", "REJECTED"] as const).map((t) => {
            const count = requests.filter((r) => r.status === t).length;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  tab === t
                    ? "bg-[#0b1f4b] text-[#f5b400]"
                    : "text-slate-600 hover:text-[#0b1f4b]"
                }`}
              >
                {t} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-sm font-semibold text-[#0b1f4b]">
          {feedback}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#e4e9f2] shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading requests...</p>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-600">
              No {tab.toLowerCase()} teacher requests.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Full Name</th>
                  <th className="px-5 py-3.5">Username</th>
                  <th className="px-5 py-3.5">Mobile Number</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Submitted</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-bold text-[#0b1f4b]">{req.full_name}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                      @{req.username}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{req.mobile_number}</td>
                    <td className="px-5 py-3.5 text-slate-500">{req.email || "—"}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {new Date(req.created_at).toLocaleDateString("en-IN")}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                          req.status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : req.status === "APPROVED"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {req.status === "PENDING" && <Clock className="w-3 h-3" />}
                        {req.status === "APPROVED" && <CheckCircle2 className="w-3 h-3" />}
                        {req.status === "REJECTED" && <XCircle className="w-3 h-3" />}
                        {req.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {req.status === "PENDING" ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            disabled={busyId === req.id}
                            onClick={() => handleDecision(req.id, "APPROVE")}
                            className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            disabled={busyId === req.id}
                            onClick={() => setRejectTarget(req)}
                            className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold border border-red-200 cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {req.rejection_reason ? `Reason: ${req.rejection_reason}` : "Reviewed"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-[#0b1f4b]">
              Reject Registration: {rejectTarget.full_name}
            </h3>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional reason for rejection..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setRejectTarget(null);
                  setReason("");
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDecision(rejectTarget.id, "REJECT", reason)}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-bold"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
