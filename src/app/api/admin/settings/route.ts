import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const [settingsRes, sessionsRes] = await Promise.all([
    supabase.from("school_settings").select("*").limit(1).single(),
    supabase.from("academic_sessions").select("*").order("start_date", { ascending: false }),
  ]);

  return NextResponse.json({
    profile: guard.ctx.profile,
    admin: guard.ctx.admin,
    schoolSettings: settingsRes.data,
    sessions: sessionsRes.data ?? [],
  });
}

export async function PATCH(request: Request) {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const adminClient = createAdminClient();
    const supabase = await createClient();

    if (body.section === "school") {
      const { id, ...fields } = body.data;
      const { error } = await supabase
        .from("school_settings")
        .update({
          school_name: fields.school_name,
          tagline: fields.tagline,
          address: fields.address,
          phone: fields.phone,
          email: fields.email,
          principal_name: fields.principal_name,
          allow_teacher_attendance_edit: Boolean(fields.allow_teacher_attendance_edit),
          attendance_cutoff_time: fields.attendance_cutoff_time || null,
          allow_teacher_self_signup: Boolean(fields.allow_teacher_self_signup),
        })
        .eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await adminClient.from("audit_logs").insert({
        actor_profile_id: guard.ctx.userId,
        actor_role: "admin",
        action: "UPDATE_SCHOOL_SETTINGS",
        entity_type: "school_settings",
        entity_id: id,
      });
      return NextResponse.json({ ok: true });
    }

    if (body.section === "admin_account") {
      const { full_name, username, mobile_number, email, designation, current_password, new_password } =
        body.data;

      // Verify current password if changing username or password
      if (new_password || username !== guard.ctx.profile.username) {
        if (!current_password) {
          return NextResponse.json(
            { error: "Current password is required to change username or password." },
            { status: 400 }
          );
        }
        const { data: authUser } = await adminClient.auth.admin.getUserById(guard.ctx.userId);
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: authUser.user?.email ?? "",
          password: String(current_password),
        });
        if (verifyErr) {
          return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
        }
      }

      const cleanUsername = String(username ?? guard.ctx.profile.username)
        .trim()
        .toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(cleanUsername)) {
        return NextResponse.json({ error: "Invalid username format." }, { status: 400 });
      }

      const { data: dupUser } = await adminClient
        .from("profiles")
        .select("id")
        .ilike("username", cleanUsername)
        .neq("id", guard.ctx.userId)
        .maybeSingle();
      if (dupUser) {
        return NextResponse.json({ error: "Username is already taken." }, { status: 409 });
      }

      const { data: dupMobile } = await adminClient
        .from("profiles")
        .select("id")
        .eq("mobile_number", String(mobile_number).trim())
        .neq("id", guard.ctx.userId)
        .maybeSingle();
      if (dupMobile) {
        return NextResponse.json({ error: "Mobile number is already in use." }, { status: 409 });
      }

      if (new_password) {
        if (String(new_password).length < 8) {
          return NextResponse.json(
            { error: "New password must be at least 8 characters." },
            { status: 400 }
          );
        }
        const { error: pwErr } = await adminClient.auth.admin.updateUserById(guard.ctx.userId, {
          password: String(new_password),
        });
        if (pwErr) return NextResponse.json({ error: pwErr.message }, { status: 400 });
      }

      await adminClient
        .from("profiles")
        .update({
          full_name: String(full_name).trim(),
          username: cleanUsername,
          mobile_number: String(mobile_number).trim(),
          email: email ? String(email).trim().toLowerCase() : null,
        })
        .eq("id", guard.ctx.userId);

      if (designation) {
        await adminClient
          .from("admins")
          .update({ designation: String(designation).trim() })
          .eq("profile_id", guard.ctx.userId);
      }

      await adminClient.from("audit_logs").insert({
        actor_profile_id: guard.ctx.userId,
        actor_role: "admin",
        action: "UPDATE_ADMIN_PROFILE",
        entity_type: "admins",
        entity_id: guard.ctx.userId,
      });

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings." },
      { status: 500 }
    );
  }
}
