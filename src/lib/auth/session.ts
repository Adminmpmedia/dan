import { cache } from "react";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { AdminRecord, Profile, TeacherRecord } from "@/lib/types/database";

export interface AuthContext {
  userId: string;
  profile: Profile;
  admin: AdminRecord | null;
  teacher: TeacherRecord | null;
}

type JoinedProfileRow = Profile & {
  admins: AdminRecord | AdminRecord[] | null;
  teachers: TeacherRecord | TeacherRecord[] | null;
};

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const supabase = await createClient();

  // getClaims() validates the JWT signature via JWKS locally in ~1ms
  // instead of making an extra Auth server round-trip on every request.
  const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsErr || !userId) {
    return null;
  }

  // Single joined query for profile + admin + teacher instead of 3 sequential queries.
  const { data: row } = await supabase
    .from("profiles")
    .select("*, admins(*), teachers:teachers!teachers_profile_id_fkey(*)")
    .eq("id", userId)
    .single<JoinedProfileRow>();

  if (!row) {
    return null;
  }

  const { admins, teachers, ...profile } = row;

  return {
    userId,
    profile,
    admin: profile.role === "admin" ? unwrapOne(admins) : null,
    teacher: profile.role === "teacher" ? unwrapOne(teachers) : null,
  };
});

export async function requireAdminPage(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/admin/login");
  }
  if (ctx.profile.role !== "admin" || ctx.profile.status !== "active" || !ctx.admin) {
    if (ctx.profile.role === "teacher") {
      redirect("/teacher");
    }
    redirect("/admin/login");
  }
  return ctx;
}

export async function requireTeacherPage(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/teacher/login");
  }
  if (ctx.profile.role === "admin") {
    redirect("/admin");
  }
  if (ctx.profile.status === "pending") {
    redirect("/teacher/pending");
  }
  if (
    ctx.profile.role !== "teacher" ||
    ctx.profile.status !== "active" ||
    !ctx.teacher ||
    !ctx.teacher.is_active
  ) {
    redirect("/teacher/login");
  }
  return ctx;
}

export async function requireAdminApi(): Promise<
  { ctx: AuthContext; errorResponse?: never } | { ctx?: never; errorResponse: NextResponse }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      errorResponse: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  if (ctx.profile.role !== "admin" || ctx.profile.status !== "active" || !ctx.admin) {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden: Admin privileges required" },
        { status: 403 }
      ),
    };
  }
  return { ctx };
}

export async function requireTeacherApi(): Promise<
  { ctx: AuthContext; errorResponse?: never } | { ctx?: never; errorResponse: NextResponse }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return {
      errorResponse: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  if (ctx.profile.role !== "teacher") {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden: Teacher access only" },
        { status: 403 }
      ),
    };
  }
  if (ctx.profile.status === "pending") {
    return {
      errorResponse: NextResponse.json(
        { error: "Your registration is waiting for Admin approval." },
        { status: 403 }
      ),
    };
  }
  if (ctx.profile.status !== "active" || !ctx.teacher || !ctx.teacher.is_active) {
    return {
      errorResponse: NextResponse.json(
        { error: "Your teacher account is inactive." },
        { status: 403 }
      ),
    };
  }
  return { ctx };
}
