"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Clock, UserPlus, ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function TeacherSignupPage() {
  const [form, setForm] = useState({
    full_name: "",
    mobile_number: "",
    username: "",
    email: "",
    password: "",
    confirm_password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submittedMsg, setSubmittedMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/teacher-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      setSubmittedMsg(data.message || "Your registration is waiting for Admin approval.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl border border-[#e4e9f2] overflow-hidden animate-fade-up">
        <div className="bg-gradient-to-r from-[#0b1f4b] to-[#1450c8] px-6 py-5 text-white border-b-4 border-[#f5b400]">
          <BrandLogo size="md" dark subtitle="Teacher Registration Request" />
        </div>

        <div className="p-6 sm:p-8">
          {submittedMsg ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
                <Clock className="w-7 h-7" />
              </div>
              <h1 className="text-xl font-extrabold text-[#0b1f4b]">
                Registration Submitted
              </h1>
              <p className="text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-4">
                {submittedMsg}
              </p>
              <p className="text-xs text-slate-500">
                Once the school Administrator approves your request, you will be able to sign in using your username <span className="font-bold text-[#0b1f4b]">@{form.username}</span>.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <Link
                  href="/teacher/login"
                  className="px-5 py-2.5 rounded-xl bg-[#1450c8] text-white font-bold text-sm"
                >
                  Go to Teacher Login
                </Link>
                <Link
                  href="/"
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm"
                >
                  Home
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h1 className="text-xl font-extrabold text-[#0b1f4b]">
                  Teacher Signup
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Submit your details. New teacher accounts require Administrator approval before dashboard access.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-600">Full Name *</label>
                  <input
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="Mr. Amit Sharma"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Mobile Number *</label>
                  <input
                    required
                    value={form.mobile_number}
                    onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                    placeholder="9876543210"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Username *</label>
                  <input
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })}
                    placeholder="amit.sharma"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Email (Optional)</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="amit@example.com"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min 8 characters"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={form.confirm_password}
                    onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                    placeholder="Re-enter password"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-[#f5b400]" />
                {loading ? "Submitting Request..." : "Submit Registration Request"}
              </button>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <Link href="/" className="inline-flex items-center gap-1 hover:text-[#0b1f4b] font-semibold">
                  <ArrowLeft className="w-3.5 h-3.5" /> Home
                </Link>
                <Link href="/teacher/login" className="text-[#1450c8] font-bold hover:underline">
                  Already approved? Sign In →
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
