"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarCheck,
  UserCheck,
  BookOpen,
  BarChart3,
  Settings,
  ShieldCheck,
  Bell,
  LogOut,
  Menu,
  X,
  Search,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { fetchWithCache, invalidateCache } from "@/lib/utils/fastFetch";
import type { Profile } from "@/lib/types/database";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/students", label: "Student Management", icon: GraduationCap },
  { href: "/admin/teachers", label: "Teacher Management", icon: Users },
  { href: "/admin/approvals", label: "Teacher Approvals", icon: ShieldCheck },
  { href: "/admin/attendance", label: "Attendance Center", icon: CalendarCheck },
  { href: "/admin/classes", label: "Classes & Sections", icon: BookOpen },
  { href: "/admin/reports", label: "Reports & Analytics", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function AdminNavList({
  activePath,
  pendingApprovals,
  onNavigate,
}: {
  activePath: string;
  pendingApprovals: number;
  onNavigate: (href: string) => void;
}) {
  return (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/admin"
            ? activePath === "/admin"
            : activePath.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            onClick={() => onNavigate(item.href)}
            className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 ${
              active
                ? "bg-[#1450c8] text-white shadow-md shadow-blue-900/20"
                : "text-slate-600 hover:bg-slate-100 hover:text-[#0b1f4b]"
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#f5b400]" : "text-slate-500"}`} />
              <span className="truncate">{item.label}</span>
            </span>
            {item.href === "/admin/approvals" && pendingApprovals > 0 && (
              <span
                className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                  active ? "bg-[#f5b400] text-[#0b1f4b]" : "bg-amber-100 text-amber-800"
                }`}
              >
                {pendingApprovals}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({
  profile,
  designation = "Super Admin",
  pendingApprovals = 0,
  children,
}: {
  profile: Profile;
  designation?: string;
  pendingApprovals?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [navTarget, setNavTarget] = useState<string | null>(null);

  const effectiveTarget = navTarget && navTarget !== pathname ? navTarget : null;
  const activePath = effectiveTarget ?? pathname;
  const isNavigating = effectiveTarget !== null;

  useEffect(() => {
    // Prefetch primary routes & fetch notifications once on mount (cached 30s)
    ADMIN_NAV.forEach((n) => router.prefetch(n.href));
    fetchWithCache<{ notifications: NotificationItem[] }>("/api/admin/notifications", {
      freshWindowMs: 30000,
    })
      .then((d) => setNotifications(d.notifications ?? []))
      .catch(() => {});
  }, [router]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await fetch("/api/admin/notifications", { method: "PATCH" });
    invalidateCache("/api/admin/notifications");
  }

  async function handleLogout() {
    setLoggingOut(true);
    invalidateCache();
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    const url = `/admin/students?search=${encodeURIComponent(searchTerm.trim())}`;
    setNavTarget("/admin/students");
    router.push(url);
  }

  function handleNavClick(href: string) {
    if (href !== pathname) {
      setNavTarget(href);
    }
    setSidebarOpen(false);
  }

  return (
    <div className="min-h-screen flex bg-[#f4f6fb] text-slate-900">
      {/* Instant Top Progress Indicator on Route Transition */}
      {isNavigating && (
        <div className="fixed top-0 inset-x-0 h-1 bg-[#0b1f4b]/15 z-50 overflow-hidden">
          <div className="h-full w-1/3 bg-gradient-to-r from-[#1450c8] via-[#f5b400] to-[#1450c8] nav-progress-bar" />
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 lg:fixed lg:inset-y-0 p-3 z-30">
        <div className="flex flex-col flex-1 bg-white rounded-2xl shadow-sm border border-[#e4e9f2] overflow-hidden">
          <div className="bg-gradient-to-br from-[#0b1f4b] to-[#133273] px-4 py-5 border-b-4 border-[#f5b400]">
            <BrandLogo size="md" dark subtitle="Admin Control Panel" />
          </div>
          <AdminNavList
            activePath={activePath}
            pendingApprovals={pendingApprovals}
            onNavigate={handleNavClick}
          />
          <div className="p-3 border-t border-slate-100">
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{loggingOut ? "Signing out..." : "Logout"}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl z-10">
            <div className="bg-gradient-to-br from-[#0b1f4b] to-[#133273] px-4 py-4 flex items-center justify-between border-b-4 border-[#f5b400]">
              <BrandLogo size="sm" dark subtitle="Admin Panel" />
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/10"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <AdminNavList
              activePath={activePath}
              pendingApprovals={pendingApprovals}
              onNavigate={handleNavClick}
            />
            <div className="p-3 border-t border-slate-100">
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-68">
        <header className="sticky top-0 z-20 bg-[#f4f6fb]/90 backdrop-blur-md border-b border-[#e4e9f2] px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-[#0b1f4b] hover:bg-slate-50"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-[#0b1f4b] truncate">
                  {ADMIN_NAV.find((n) =>
                    n.href === "/admin" ? activePath === "/admin" : activePath.startsWith(n.href)
                  )?.label ?? "Admin Panel"}
                </h1>
                <p className="text-xs text-slate-500 hidden sm:block truncate">
                  D.A.V Inter College — Official Administration & Attendance Management
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <form onSubmit={handleQuickSearch} className="hidden md:flex items-center relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search students by name or roll..."
                  className="pl-9 pr-3 py-1.5 w-64 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1450c8]/30 focus:border-[#1450c8]"
                />
              </form>

              <div className="relative">
                <button
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    if (!notifOpen && unreadCount > 0) void markAllRead();
                  }}
                  className="relative p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-40">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Notifications
                      </span>
                      <button
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-slate-400 hover:text-slate-600"
                      >
                        Close
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 mt-1">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <div key={n.id} className="py-2.5 text-xs">
                            <p className="font-semibold text-[#0b1f4b]">{n.title}</p>
                            <p className="text-slate-600 mt-0.5">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/admin/settings"
                prefetch={true}
                onClick={() => handleNavClick("/admin/settings")}
                className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 hover:border-[#1450c8]/40 transition"
              >
                <div className="w-7 h-7 rounded-lg bg-[#0b1f4b] text-[#f5b400] flex items-center justify-center font-bold text-xs">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-bold text-[#0b1f4b] max-w-[120px] truncate">
                    {profile.full_name}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{designation}</p>
                </div>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
