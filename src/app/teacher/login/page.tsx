"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Eye, EyeOff, ArrowLeft, Clock } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function TeacherLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setIsPending(false);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, portal: "teacher" }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "PENDING_APPROVAL") setIsPending(true);
        setError(data.error || "Login failed.");
        return;
      }
      router.push(data.redirectTo || "/teacher");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#e4e9f2] overflow-hidden animate-fade-up">
        <div className="bg-gradient-to-r from-[#0b1f4b] to-[#1450c8] px-6 py-6 text-white border-b-4 border-[#f5b400]">
          <BrandLogo size="md" dark subtitle="Teacher Portal" />
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0b1f4b] bg-[#fef6d8] px-2.5 py-1 rounded-full mb-2">
              <GraduationCap className="w-3.5 h-3.5 text-[#0b1f4b]" />
              Faculty Access
            </div>
            <h1 className="text-2xl font-extrabold text-[#0b1f4b]">Teacher Sign In</h1>
            <p className="text-sm text-slate-500 mt-1">
              Sign in with your approved teacher username and password.
            </p>
          </div>

          {error && (
            <div
              className={`p-3.5 rounded-xl border text-sm font-medium flex items-start gap-2.5 ${
                isPending
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {isPending && <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />}
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Username or Email
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. rsharma"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#1450c8]/30 focus:border-[#1450c8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Password
            </label>
            <div className="relative">
              <input
                type={showPw ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-3 pr-11 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#1450c8]/30 focus:border-[#1450c8]"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#1450c8] hover:bg-blue-700 text-white font-bold text-sm shadow-md transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign In to Teacher Portal"}
          </button>

          <p className="text-center text-xs text-slate-600">
            New teacher at D.A.V Inter College?{" "}
            <Link href="/teacher/signup" className="text-[#1450c8] font-bold hover:underline">
              Register for Approval
            </Link>
          </p>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-[#0b1f4b] font-semibold">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>
            <Link href="/admin/login" className="hover:text-[#0b1f4b] font-semibold">
              Admin Login →
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
