"use client";

import React, { useEffect, useState } from "react";
import { Save, Shield, Building2, Calendar } from "lucide-react";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const [adminAccount, setAdminAccount] = useState({
    full_name: "",
    username: "",
    mobile_number: "",
    email: "",
    designation: "",
    current_password: "",
    new_password: "",
  });

  const [school, setSchool] = useState({
    id: "",
    school_name: "D.A.V Inter College",
    tagline: "",
    address: "",
    phone: "",
    email: "",
    principal_name: "",
    allow_teacher_attendance_edit: false,
    attendance_cutoff_time: "11:30:00",
    allow_teacher_self_signup: true,
  });

  const [sessions, setSessions] = useState<
    { id: string; name: string; start_date: string; end_date: string; is_current: boolean }[]
  >([]);
  const [newSession, setNewSession] = useState({
    name: "",
    start_date: "",
    end_date: "",
    is_current: true,
  });

  async function loadSettings() {
    setLoading(true);
    const res = await fetch("/api/admin/settings");
    const d = await res.json();
    if (d.profile) {
      setAdminAccount({
        full_name: d.profile.full_name ?? "",
        username: d.profile.username ?? "",
        mobile_number: d.profile.mobile_number ?? "",
        email: d.profile.email ?? "",
        designation: d.admin?.designation ?? "Super Admin",
        current_password: "",
        new_password: "",
      });
    }
    if (d.schoolSettings) {
      setSchool({
        id: d.schoolSettings.id,
        school_name: d.schoolSettings.school_name ?? "D.A.V Inter College",
        tagline: d.schoolSettings.tagline ?? "",
        address: d.schoolSettings.address ?? "",
        phone: d.schoolSettings.phone ?? "",
        email: d.schoolSettings.email ?? "",
        principal_name: d.schoolSettings.principal_name ?? "",
        allow_teacher_attendance_edit: Boolean(d.schoolSettings.allow_teacher_attendance_edit),
        attendance_cutoff_time: d.schoolSettings.attendance_cutoff_time ?? "11:30:00",
        allow_teacher_self_signup: Boolean(d.schoolSettings.allow_teacher_self_signup),
      });
    }
    setSessions(d.sessions ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadSettings());
  }, []);

  async function saveAdminAccount(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFeedback("");
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section: "admin_account", data: adminAccount }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Failed to update admin account.");
      return;
    }
    setFeedback("Admin account updated successfully.");
    setAdminAccount((p) => ({ ...p, current_password: "", new_password: "" }));
  }

  async function saveSchool(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFeedback("");
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section: "school", data: school }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Failed to save school settings.");
      return;
    }
    setFeedback("School & attendance settings saved.");
  }

  async function createSession(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFeedback("");
    const res = await fetch("/api/admin/academics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "session", ...newSession }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Failed to create session.");
      return;
    }
    setNewSession({ name: "", start_date: "", end_date: "", is_current: true });
    setFeedback("Academic session created.");
    await loadSettings();
  }

  async function setCurrentSession(id: string) {
    const res = await fetch("/api/admin/academics", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "set_current_session", session_id: id }),
    });
    if (res.ok) {
      setFeedback("Active academic session updated.");
      await loadSettings();
    }
  }

  if (loading) {
    return <p className="p-8 text-center text-sm text-slate-500">Loading settings...</p>;
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h2 className="text-xl font-extrabold text-[#0b1f4b]">System & Account Settings</h2>
        <p className="text-sm text-slate-500">
          Manage administrator credentials, school details, teacher permissions, and academic sessions.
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Admin Account Settings */}
        <form
          onSubmit={saveAdminAccount}
          className="bg-white rounded-2xl border border-[#e4e9f2] p-6 space-y-4"
        >
          <h3 className="text-base font-extrabold text-[#0b1f4b] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1450c8]" />
            Admin Profile & Credentials
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-bold text-slate-600">Full Name</label>
              <input
                required
                value={adminAccount.full_name}
                onChange={(e) => setAdminAccount({ ...adminAccount, full_name: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Designation</label>
              <input
                value={adminAccount.designation}
                onChange={(e) => setAdminAccount({ ...adminAccount, designation: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Admin Username</label>
              <input
                required
                value={adminAccount.username}
                onChange={(e) =>
                  setAdminAccount({ ...adminAccount, username: e.target.value.toLowerCase() })
                }
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Mobile Number</label>
              <input
                required
                value={adminAccount.mobile_number}
                onChange={(e) => setAdminAccount({ ...adminAccount, mobile_number: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Email</label>
            <input
              type="email"
              value={adminAccount.email}
              onChange={(e) => setAdminAccount({ ...adminAccount, email: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t">
            <div>
              <label className="text-xs font-bold text-slate-600">
                Current Password (for username/pw change)
              </label>
              <input
                type="password"
                value={adminAccount.current_password}
                onChange={(e) =>
                  setAdminAccount({ ...adminAccount, current_password: e.target.value })
                }
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">New Password (Optional)</label>
              <input
                type="password"
                value={adminAccount.new_password}
                onChange={(e) => setAdminAccount({ ...adminAccount, new_password: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1f4b] text-white text-xs font-bold cursor-pointer">
            <Save className="w-4 h-4 text-[#f5b400]" />
            Save Admin Account
          </button>
        </form>

        {/* School & Permissions Settings */}
        <form
          onSubmit={saveSchool}
          className="bg-white rounded-2xl border border-[#e4e9f2] p-6 space-y-4"
        >
          <h3 className="text-base font-extrabold text-[#0b1f4b] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#1450c8]" />
            School Information & Attendance Permissions
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-bold text-slate-600">School Name</label>
              <input
                required
                value={school.school_name}
                onChange={(e) => setSchool({ ...school, school_name: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Principal Name</label>
              <input
                value={school.principal_name}
                onChange={(e) => setSchool({ ...school, principal_name: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">School Phone</label>
              <input
                value={school.phone}
                onChange={(e) => setSchool({ ...school, phone: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Attendance Cutoff Time</label>
              <input
                type="time"
                value={school.attendance_cutoff_time}
                onChange={(e) => setSchool({ ...school, attendance_cutoff_time: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Address</label>
            <input
              value={school.address}
              onChange={(e) => setSchool({ ...school, address: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="space-y-2 pt-2 border-t text-xs font-semibold text-slate-700">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={school.allow_teacher_attendance_edit}
                onChange={(e) =>
                  setSchool({ ...school, allow_teacher_attendance_edit: e.target.checked })
                }
              />
              Allow all teachers to edit submitted attendance (global override)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={school.allow_teacher_self_signup}
                onChange={(e) =>
                  setSchool({ ...school, allow_teacher_self_signup: e.target.checked })
                }
              />
              Enable public Teacher Signup (requires Admin approval)
            </label>
          </div>
          <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1450c8] text-white text-xs font-bold cursor-pointer">
            <Save className="w-4 h-4" />
            Save School Settings
          </button>
        </form>
      </div>

      {/* Academic Sessions */}
      <div className="bg-white rounded-2xl border border-[#e4e9f2] p-6 space-y-4">
        <h3 className="text-base font-extrabold text-[#0b1f4b] flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#1450c8]" />
          Academic Sessions
        </h3>
        <div className="flex flex-wrap gap-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              className={`px-4 py-2.5 rounded-xl border text-xs flex items-center gap-3 ${
                s.is_current
                  ? "bg-[#0b1f4b] text-white border-[#0b1f4b]"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <div>
                <p className="font-extrabold">{s.name}</p>
                <p className="opacity-75">
                  {s.start_date} to {s.end_date}
                </p>
              </div>
              {s.is_current ? (
                <span className="px-2 py-0.5 rounded-md bg-[#f5b400] text-[#0b1f4b] font-bold">
                  Current
                </span>
              ) : (
                <button
                  onClick={() => setCurrentSession(s.id)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[#0b1f4b] font-bold cursor-pointer"
                >
                  Set Active
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={createSession} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t">
          <input
            required
            value={newSession.name}
            onChange={(e) => setNewSession({ ...newSession, name: e.target.value })}
            placeholder="Session (e.g. 2027-2028)"
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="date"
            required
            value={newSession.start_date}
            onChange={(e) => setNewSession({ ...newSession, start_date: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="date"
            required
            value={newSession.end_date}
            onChange={(e) => setNewSession({ ...newSession, end_date: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <button className="px-4 py-2 rounded-xl bg-[#0b1f4b] text-[#f5b400] text-xs font-bold cursor-pointer">
            + Create Session
          </button>
        </form>
      </div>
    </div>
  );
}
