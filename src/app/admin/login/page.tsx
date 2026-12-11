"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Shield, Eye, EyeOff, ArrowLeft, Lock } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function AdminLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, portal: "admin" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed.");
        return;
      }
      router.push(data.redirectTo || "/admin");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#071535] via-[#0b1f4b] to-[#133273] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-white/20 animate-fade-up">
        <div className="bg-[#0b1f4b] px-6 py-6 text-white border-b-4 border-[#f5b400]">
          <BrandLogo size="md" dark subtitle="Administrator Portal" />
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0b1f4b] bg-amber-100 px-2.5 py-1 rounded-full mb-2">
              <Shield className="w-3.5 h-3.5 text-[#0b1f4b]" />
              Restricted Access
            </div>
            <h1 className="text-2xl font-extrabold text-[#0b1f4b]">Admin Sign In</h1>
            <p className="text-sm text-slate-500 mt-1">
              Sign in with your administrator username and password.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Admin Username or Email
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. admin"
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
                placeholder="Enter admin password"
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
            className="w-full py-3 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition disabled:opacity-60 cursor-pointer"
          >
            <Lock className="w-4 h-4 text-[#f5b400]" />
            {loading ? "Authenticating..." : "Access Admin Panel"}
          </button>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-[#0b1f4b] font-semibold">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>
            <Link href="/teacher/login" className="text-[#1450c8] font-semibold hover:underline">
              Teacher Portal →
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
