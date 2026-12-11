"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Lock, ArrowLeft, CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function AdminSetupPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [alreadyInitialized, setAlreadyInitialized] = useState(false);
  const [missingKey, setMissingKey] = useState(false);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("admin");
  const [mobileNumber, setMobileNumber] = useState("");
  const [email, setEmail] = useState("");
  const [designation, setDesignation] = useState("Principal / Super Admin");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch("/api/auth/setup-status")
      .then((r) => r.json())
      .then((d) => {
        if (d.missingSecretKey) setMissingKey(true);
        if (d.initialized) setAlreadyInitialized(true);
      })
      .finally(() => setChecking(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/bootstrap-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          username,
          mobile_number: mobileNumber,
          email,
          designation,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Setup failed.");
        return;
      }
      setDone(true);
      setTimeout(() => router.push("/admin/login"), 1800);
    } catch {
      setError("Network error occurred.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#071535] via-[#0b1f4b] to-[#133273] p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden animate-fade-up">
        <div className="bg-[#0b1f4b] px-6 py-5 text-white border-b-4 border-[#f5b400]">
          <BrandLogo size="md" dark subtitle="One-Time Secure Initial Setup" />
        </div>

        <div className="p-6 sm:p-8">
          {checking ? (
            <p className="text-sm text-slate-500 text-center py-8">
              Checking system initialization status...
            </p>
          ) : missingKey ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm">
                <p className="font-bold">Supabase Secret Key Required</p>
                <p className="mt-1">
                  Please add <code className="font-mono bg-amber-100 px-1">SUPABASE_SECRET_KEY</code> to{" "}
                  <code className="font-mono">.env.local</code> (server-only) before running initial Admin setup.
                </p>
              </div>
              <Link href="/" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0b1f4b]">
                <ArrowLeft className="w-4 h-4" /> Back to Home
              </Link>
            </div>
          ) : alreadyInitialized ? (
            <div className="space-y-4 text-center py-4">
              <div className="w-12 h-12 rounded-2xl bg-green-100 text-green-700 mx-auto flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-extrabold text-[#0b1f4b]">
                Admin Setup Already Completed
              </h1>
              <p className="text-sm text-slate-600">
                Public Admin registration is permanently disabled for security. Please sign in through the Admin Login portal.
              </p>
              <Link
                href="/admin/login"
                className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0b1f4b] text-white font-bold text-sm"
              >
                Go to Admin Login
              </Link>
            </div>
          ) : done ? (
            <div className="space-y-3 text-center py-6">
              <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto" />
              <h2 className="text-xl font-extrabold text-[#0b1f4b]">
                Admin Account Initialized!
              </h2>
              <p className="text-sm text-slate-600">
                Redirecting you to the Admin Login portal...
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h1 className="text-xl font-extrabold text-[#0b1f4b]">
                  Create Initial Super Admin
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  This setup runs once and permanently locks public Admin signup afterward.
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
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. R. K. Sharma"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Designation</label>
                  <input
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Admin Username *</label>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Mobile Number *</label>
                  <input
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="9876543210"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600">Email (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="principal@davintercollege.edu.in"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-600">Password (min 8 chars) *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Lock className="w-4 h-4 text-[#f5b400]" />
                {loading ? "Initializing..." : "Create Super Admin"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
