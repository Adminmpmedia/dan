"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardCheck,
  Users,
  History,
  Settings,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { invalidateCache } from "@/lib/utils/fastFetch";
import type { Profile } from "@/lib/types/database";

const TEACHER_NAV = [
  { href: "/teacher", label: "Dashboard", icon: LayoutDashboard },
  { href: "/teacher/attendance", label: "Mark Attendance", icon: ClipboardCheck },
  { href: "/teacher/students", label: "My Students", icon: Users },
  { href: "/teacher/history", label: "Attendance History", icon: History },
  { href: "/teacher/settings", label: "Account Settings", icon: Settings },
];

export function TeacherShell({
  profile,
  qualification,
  children,
}: {
  profile: Profile;
  qualification?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [navTarget, setNavTarget] = useState<string | null>(null);

  const effectiveTarget = navTarget && navTarget !== pathname ? navTarget : null;
  const activePath = effectiveTarget ?? pathname;
  const isNavigating = effectiveTarget !== null;

  useEffect(() => {
    TEACHER_NAV.forEach((n) => router.prefetch(n.href));
  }, [router]);

  function handleNavClick(href: string) {
    if (href !== pathname) {
      setNavTarget(href);
    }
    setDrawerOpen(false);
  }

  async function handleLogout() {
    setLoggingOut(true);
    invalidateCache();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/teacher/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-slate-900 pb-16 md:pb-0">
      {isNavigating && (
        <div className="fixed top-0 inset-x-0 h-1 bg-[#0b1f4b]/20 z-50 overflow-hidden">
          <div className="h-full w-1/3 bg-gradient-to-r from-[#f5b400] via-white to-[#f5b400] nav-progress-bar" />
        </div>
      )}

      {/* Distinct Teacher Top Bar (Deep Navy + Golden Yellow Ribbon) */}
      <header className="sticky top-0 z-30 bg-[#0b1f4b] text-white border-b-4 border-[#f5b400] shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="md:hidden p-2 rounded-lg bg-white/10 hover:bg-white/20"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <BrandLogo size="sm" dark subtitle="Faculty & Attendance Portal" />
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {TEACHER_NAV.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/teacher"
                  ? activePath === "/teacher"
                  : activePath.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => handleNavClick(item.href)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all duration-150 ${
                    active
                      ? "bg-[#f5b400] text-[#0b1f4b] shadow-sm"
                      : "text-slate-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/teacher/settings"
              prefetch={true}
              onClick={() => handleNavClick("/teacher/settings")}
              className="hidden sm:flex items-center gap-2 bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-xl transition"
            >
              <GraduationCap className="w-4 h-4 text-[#f5b400]" />
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-white max-w-[130px] truncate">
                  {profile.full_name}
                </p>
                <p className="text-[10px] text-amber-300 truncate">
                  {qualification || `@${profile.username}`}
                </p>
              </div>
            </Link>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-red-500/20 text-red-200 hover:bg-red-500/30 border border-red-400/30 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{loggingOut ? "..." : "Logout"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl z-10">
            <div className="bg-[#0b1f4b] px-4 py-4 flex items-center justify-between border-b-4 border-[#f5b400]">
              <BrandLogo size="sm" dark subtitle="Teacher Portal" />
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {TEACHER_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/teacher"
                    ? activePath === "/teacher"
                    : activePath.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => handleNavClick(item.href)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                      active
                        ? "bg-[#0b1f4b] text-[#f5b400]"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-3 border-t">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-600 bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {children}
      </main>

      {/* Mobile Quick Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 flex items-center justify-around py-1.5 z-30 shadow-lg">
        {TEACHER_NAV.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/teacher"
              ? activePath === "/teacher"
              : activePath.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => handleNavClick(item.href)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-semibold ${
                active ? "text-[#0b1f4b]" : "text-slate-500"
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? "text-[#f5b400]" : ""}`} />
              <span>{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
