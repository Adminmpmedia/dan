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

export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (!profile) {
    return null;
  }

  let admin: AdminRecord | null = null;
  let teacher: TeacherRecord | null = null;

  if (profile.role === "admin") {
    const { data } = await supabase
      .from("admins")
      .select("*")
      .eq("profile_id", profile.id)
      .single<AdminRecord>();
    admin = data ?? null;
  } else if (profile.role === "teacher") {
    const { data } = await supabase
      .from("teachers")
      .select("*")
      .eq("profile_id", profile.id)
      .single<TeacherRecord>();
    teacher = data ?? null;
  }

  return {
    userId: user.id,
    profile,
    admin,
    teacher,
  };
}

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
