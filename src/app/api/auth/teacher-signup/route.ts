import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.full_name ?? "").trim();
    const mobileNumber = String(body.mobile_number ?? "").trim();
    const username = String(body.username ?? "").trim().toLowerCase();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const confirmPassword = String(body.confirm_password ?? "");

    if (!fullName || !mobileNumber || !username || !password || !confirmPassword) {
      return NextResponse.json(
        { error: "Please fill in all required fields." },
        { status: 400 }
      );
    }

    if (!/^[0-9+\-\s]{10,15}$/.test(mobileNumber)) {
      return NextResponse.json(
        { error: "Please enter a valid mobile number (10-15 digits)." },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        { error: "Username must be 3-30 characters (lowercase letters, numbers, ., _, -)." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: "Password and Confirm Password do not match." },
        { status: 400 }
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address or leave it blank." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: settings } = await admin
      .from("school_settings")
      .select("allow_teacher_self_signup")
      .limit(1)
      .maybeSingle();

    if (settings && settings.allow_teacher_self_signup === false) {
      return NextResponse.json(
        { error: "Teacher self-registration is currently disabled by Admin." },
        { status: 403 }
      );
    }

    // Check username uniqueness
    const { data: existingUsername } = await admin
      .from("profiles")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

    if (existingUsername) {
      return NextResponse.json(
        { error: "This username is already taken. Please choose another." },
        { status: 409 }
      );
    }

    // Check mobile uniqueness
    const { data: existingMobile } = await admin
      .from("profiles")
      .select("id")
      .eq("mobile_number", mobileNumber)
      .maybeSingle();

    if (existingMobile) {
      return NextResponse.json(
        { error: "This mobile number is already registered." },
        { status: 409 }
      );
    }

    const internalEmail =
      email || `${username}.${Date.now()}@teacher.davintercollege.local`;

    const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
      email: internalEmail,
      password,
      email_confirm: true,
      app_metadata: { role: "teacher" },
      user_metadata: { full_name: fullName },
    });

    if (authErr || !createdAuth.user) {
      return NextResponse.json(
        { error: authErr?.message ?? "Failed to create registration." },
        { status: 400 }
      );
    }

    const userId = createdAuth.user.id;

    const { error: profileErr } = await admin.from("profiles").insert({
      id: userId,
      role: "teacher",
      full_name: fullName,
      username,
      mobile_number: mobileNumber,
      email: email || null,
      status: "pending",
    });

    if (profileErr) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: profileErr.message }, { status: 400 });
    }

    const { error: teacherErr } = await admin.from("teachers").insert({
      profile_id: userId,
      is_active: false,
      can_edit_attendance: false,
    });

    if (teacherErr) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: teacherErr.message }, { status: 400 });
    }

    const { error: reqErr } = await admin.from("teacher_signup_requests").insert({
      profile_id: userId,
      full_name: fullName,
      mobile_number: mobileNumber,
      username,
      email: email || null,
      status: "PENDING",
    });

    if (reqErr) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: reqErr.message }, { status: 400 });
    }

    await admin.from("notifications").insert({
      recipient_role: "admin",
      title: "New Teacher Signup Request",
      message: `${fullName} (@${username}) has requested teacher account approval.`,
      type: "approval",
      metadata: { profile_id: userId, username },
    });

    await admin.from("audit_logs").insert({
      actor_profile_id: userId,
      actor_role: "teacher",
      action: "TEACHER_SIGNUP_REQUEST",
      entity_type: "teacher_signup_requests",
      entity_id: userId,
      details: { full_name: fullName, username, mobile_number: mobileNumber },
    });

    return NextResponse.json({
      ok: true,
      status: "PENDING",
      message: "Your registration is waiting for Admin approval.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Signup failed." },
      { status: 500 }
    );
  }
}
