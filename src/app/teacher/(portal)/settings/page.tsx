"use client";

import React, { useEffect, useState } from "react";
import { Save, ShieldCheck } from "lucide-react";

export default function TeacherSettingsPage() {
  const [form, setForm] = useState({
    full_name: "",
    username: "",
    mobile_number: "",
    email: "",
    qualification: "",
    current_password: "",
    new_password: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/teacher/account")
      .then((r) => r.json())
      .then((d) => {
        if (d.profile) {
          setForm({
            full_name: d.profile.full_name ?? "",
            username: d.profile.username ?? "",
            mobile_number: d.profile.mobile_number ?? "",
            email: d.profile.email ?? "",
            qualification: d.teacher?.qualification ?? "",
            current_password: "",
            new_password: "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFeedback("");
    setSaving(true);
    try {
      const res = await fetch("/api/teacher/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update account.");
        return;
      }
      setFeedback(data.message || "Account settings updated successfully.");
      setForm((p) => ({ ...p, current_password: "", new_password: "" }));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="p-8 text-center text-sm text-slate-500">Loading settings...</p>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-up">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1f4b]">
          Teacher Account Settings
        </h1>
        <p className="text-sm text-slate-500">
          Update your username, mobile number, profile details, or password. Current password verification is required.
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

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-[#e4e9f2] p-6 space-y-4 shadow-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-600">Full Name *</label>
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Username *</label>
            <input
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Mobile Number *</label>
            <input
              required
              value={form.mobile_number}
              onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Email (Optional)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-600">Qualification</label>
          <input
            value={form.qualification}
            onChange={(e) => setForm({ ...form, qualification: e.target.value })}
            placeholder="M.A., B.Ed."
            className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="pt-3 border-t space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0b1f4b]">
            <ShieldCheck className="w-4 h-4 text-[#1450c8]" />
            Security Verification
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-600">
                Current Password (Required) *
              </label>
              <input
                type="password"
                required
                value={form.current_password}
                onChange={(e) => setForm({ ...form, current_password: e.target.value })}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">
                New Password (Optional, min 8 chars)
              </label>
              <input
                type="password"
                minLength={8}
                value={form.new_password}
                onChange={(e) => setForm({ ...form, new_password: e.target.value })}
                placeholder="Leave blank to keep current"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4 text-[#f5b400]" />
          {saving ? "Saving..." : "Update Account Settings"}
        </button>
      </form>
    </div>
  );
}
