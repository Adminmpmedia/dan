import Link from "next/link";
import { Shield, GraduationCap, UserPlus, CheckCircle2, Lock, BarChart3 } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let adminInitialized = true;
  let configError = false;
  try {
    const admin = createAdminClient();
    const { count } = await admin
      .from("admins")
      .select("id", { count: "exact", head: true });
    adminInitialized = (count ?? 0) > 0;
  } catch {
    configError = true;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6fb]">
      {/* Top Hero Banner */}
      <header className="bg-gradient-to-br from-[#071535] via-[#0b1f4b] to-[#133273] text-white border-b-4 border-[#f5b400]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <BrandLogo size="lg" dark subtitle="School Management & Attendance Portal" />
          <div className="flex items-center gap-2.5">
            <Link
              href="/teacher/login"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition"
            >
              Teacher Login
            </Link>
            <Link
              href="/admin/login"
              className="px-4 py-2 rounded-xl text-sm font-bold bg-[#f5b400] hover:bg-amber-400 text-[#0b1f4b] shadow-sm transition"
            >
              Admin Portal
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        {configError && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Server Configuration Notice:</strong> Add{" "}
            <code className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">
              SUPABASE_SECRET_KEY
            </code>{" "}
            (from Supabase Project Settings → API Keys) to <code className="font-mono">.env.local</code>{" "}
            to enable server-side Admin & Auth operations.
          </div>
        )}

        {!configError && !adminInitialized && (
          <div className="rounded-2xl border-2 border-[#f5b400] bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div>
              <h2 className="text-base font-bold text-[#0b1f4b]">
                Initial Administrator Setup Required
              </h2>
              <p className="text-sm text-slate-700 mt-0.5">
                No administrator account exists yet. Complete the one-time secure setup to initialize D.A.V Inter College.
              </p>
            </div>
            <Link
              href="/admin/setup"
              className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1f4b] text-[#f5b400] font-bold text-sm hover:bg-[#133273] transition"
            >
              <Lock className="w-4 h-4" />
              Setup Admin Account
            </Link>
          </div>
        )}

        <section className="text-center max-w-3xl mx-auto space-y-4">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#0b1f4b]/10 text-[#0b1f4b] text-xs font-bold tracking-wide uppercase">
            Academic Session 2026–2027
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0b1f4b] tracking-tight">
            D.A.V Inter College Digital Campus
          </h1>
          <p className="text-slate-600 text-base sm:text-lg">
            Unified academic administration, role-secured teacher portal, real-time attendance tracking, and verified institutional analytics.
          </p>
        </section>

        {/* Two Separate Portal Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Admin Panel Card */}
          <div className="bg-white rounded-3xl border border-[#e4e9f2] shadow-sm hover:shadow-lg transition p-7 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#0b1f4b] text-[#f5b400] flex items-center justify-center mb-5">
                <Shield className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-extrabold text-[#0b1f4b]">
                Administrator Panel
              </h2>
              <p className="text-sm text-slate-600 mt-2">
                Full institutional authority: manage students, faculty accounts, teacher signup approvals, classes, attendance corrections, and PDF/Excel analytics.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  Teacher onboarding, approvals & credentials control
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  Student management, CSV/Excel bulk import & promotion
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  Daily, weekly & monthly attendance reports (PDF/Excel)
                </li>
              </ul>
            </div>
            <div className="mt-7 pt-5 border-t border-slate-100 flex flex-wrap gap-3">
              <Link
                href="/admin/login"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0b1f4b] hover:bg-[#133273] text-white font-bold text-sm transition"
              >
                <Lock className="w-4 h-4 text-[#f5b400]" />
                Admin Login
              </Link>
              {!configError && !adminInitialized && (
                <Link
                  href="/admin/setup"
                  className="inline-flex items-center justify-center px-4 py-3 rounded-xl bg-[#f5b400] text-[#0b1f4b] font-bold text-sm hover:bg-amber-400 transition"
                >
                  Initial Setup
                </Link>
              )}
            </div>
          </div>

          {/* Teacher Panel Card */}
          <div className="bg-white rounded-3xl border border-[#e4e9f2] shadow-sm hover:shadow-lg transition p-7 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#f5b400]/20 text-[#0b1f4b] border border-[#f5b400]/50 flex items-center justify-center mb-5">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-extrabold text-[#0b1f4b]">
                Teacher Portal
              </h2>
              <p className="text-sm text-slate-600 mt-2">
                Fast, mobile-optimized classroom workspace for assigned classes: mark daily attendance in seconds, search assigned students, and review attendance history.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  One-tap Present/Absent & Mark All Present/Absent
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  Duplicate submission protection per class & date
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                  Self-registration with Admin verification workflow
                </li>
              </ul>
            </div>
            <div className="mt-7 pt-5 border-t border-slate-100 flex flex-wrap gap-3">
              <Link
                href="/teacher/login"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1450c8] hover:bg-blue-700 text-white font-bold text-sm transition"
              >
                Teacher Login
              </Link>
              <Link
                href="/teacher/signup"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0b1f4b] font-bold text-sm transition"
              >
                <UserPlus className="w-4 h-4" />
                Teacher Signup
              </Link>
            </div>
          </div>
        </section>

        {/* Bottom Feature Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-[#e4e9f2] p-5 flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#0b1f4b] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#0b1f4b]">Database-Enforced RLS</h3>
              <p className="text-xs text-slate-600 mt-1">
                Row Level Security ensures teachers access only their assigned sections and never Admin controls.
              </p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#e4e9f2] p-5 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#0b1f4b]">Zero Duplicate Attendance</h3>
              <p className="text-xs text-slate-600 mt-1">
                Unique database constraints enforce one attendance record per student, date, and academic session.
              </p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#e4e9f2] p-5 flex items-start gap-3">
            <BarChart3 className="w-5 h-5 text-[#f5b400] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#0b1f4b]">Live Analytics & Exports</h3>
              <p className="text-xs text-slate-600 mt-1">
                Generate daily, weekly, and monthly attendance reports in PDF and Excel directly from live records.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} D.A.V Inter College. All rights reserved.
      </footer>
    </div>
  );
}
