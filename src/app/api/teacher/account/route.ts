import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const guard = await requireTeacherApi();
  if (guard.errorResponse) return guard.errorResponse;

  return NextResponse.json({
    profile: guard.ctx.profile,
    teacher: guard.ctx.teacher,
  });
}

export async function PATCH(request: Request) {
  const guard = await requireTeacherApi();
  if (guard.errorResponse) return guard.errorResponse;

  try {
    const body = await request.json();
    const currentPassword = String(body.current_password ?? "");
    const fullName = String(body.full_name ?? guard.ctx.profile.full_name).trim();
    const username = String(body.username ?? guard.ctx.profile.username)
      .trim()
      .toLowerCase();
    const mobileNumber = String(
      body.mobile_number ?? guard.ctx.profile.mobile_number
    ).trim();
    const email =
      body.email !== undefined
        ? body.email
          ? String(body.email).trim().toLowerCase()
          : null
        : guard.ctx.profile.email;
    const qualification =
      body.qualification !== undefined
        ? body.qualification
          ? String(body.qualification).trim()
          : null
        : guard.ctx.teacher?.qualification ?? null;
    const newPassword = body.new_password ? String(body.new_password) : "";

    if (!currentPassword) {
      return NextResponse.json(
        { error: "Current password verification is required to save account changes." },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        { error: "Username must be 3-30 characters (letters, numbers, ., _, -)." },
        { status: 400 }
      );
    }

    if (!/^[0-9+\-\s]{10,15}$/.test(mobileNumber)) {
      return NextResponse.json(
        { error: "Enter a valid mobile number (10-15 digits)." },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();
    const supabase = await createClient();

    // Verify current password against Supabase Auth
    const { data: authUserData } = await adminClient.auth.admin.getUserById(
      guard.ctx.userId
    );
    const authEmail = authUserData.user?.email;
    if (!authEmail) {
      return NextResponse.json({ error: "Auth account not found." }, { status: 404 });
    }

    const { error: pwVerifyErr } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password: currentPassword,
    });

    if (pwVerifyErr) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    // Validate username uniqueness
    const { data: dupUser } = await adminClient
      .from("profiles")
      .select("id")
      .ilike("username", username)
      .neq("id", guard.ctx.userId)
      .maybeSingle();

    if (dupUser) {
      return NextResponse.json(
        { error: "Username is already taken by another account." },
        { status: 409 }
      );
    }

    // Validate mobile number uniqueness
    const { data: dupMobile } = await adminClient
      .from("profiles")
      .select("id")
      .eq("mobile_number", mobileNumber)
      .neq("id", guard.ctx.userId)
      .maybeSingle();

    if (dupMobile) {
      return NextResponse.json(
        { error: "Mobile number is already registered to another account." },
        { status: 409 }
      );
    }

    // Synchronize password in Supabase Auth if requested
    if (newPassword) {
      if (newPassword.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters." },
          { status: 400 }
        );
      }
      const { error: updatePwErr } = await adminClient.auth.admin.updateUserById(
        guard.ctx.userId,
        {
          password: newPassword,
          user_metadata: { full_name: fullName },
        }
      );
      if (updatePwErr) {
        return NextResponse.json({ error: updatePwErr.message }, { status: 400 });
      }
    } else {
      await adminClient.auth.admin.updateUserById(guard.ctx.userId, {
        user_metadata: { full_name: fullName },
      });
    }

    const { error: profErr } = await adminClient
      .from("profiles")
      .update({
        full_name: fullName,
        username,
        mobile_number: mobileNumber,
        email,
      })
      .eq("id", guard.ctx.userId);

    if (profErr) {
      return NextResponse.json({ error: profErr.message }, { status: 400 });
    }

    await adminClient
      .from("teachers")
      .update({ qualification })
      .eq("profile_id", guard.ctx.userId);

    await adminClient.from("audit_logs").insert({
      actor_profile_id: guard.ctx.userId,
      actor_role: "teacher",
      action: "TEACHER_UPDATE_ACCOUNT",
      entity_type: "profiles",
      entity_id: guard.ctx.userId,
      details: { username, mobile_number: mobileNumber, password_changed: Boolean(newPassword) },
    });

    return NextResponse.json({ ok: true, message: "Account settings updated successfully." });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update account." },
      { status: 500 }
    );
  }
}
