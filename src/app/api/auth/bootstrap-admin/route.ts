import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.full_name ?? "").trim();
    const username = String(body.username ?? "").trim().toLowerCase();
    const mobileNumber = String(body.mobile_number ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const designation = String(body.designation ?? "Super Admin").trim();

    if (!fullName || !username || !mobileNumber || !password) {
      return NextResponse.json(
        { error: "Full name, username, mobile number, and password are required." },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return NextResponse.json(
        { error: "Username must be 3-30 characters (letters, numbers, ., _, -)." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Strict check: only allow if zero admins exist
    const { count, error: countErr } = await admin
      .from("admins")
      .select("id", { count: "exact", head: true });

    if (countErr) {
      return NextResponse.json({ error: countErr.message }, { status: 500 });
    }

    if ((count ?? 0) > 0) {
      return NextResponse.json(
        { error: "Initial admin setup is already complete. Public admin signup is disabled." },
        { status: 403 }
      );
    }

    const authEmail =
      email || `${username}.${Date.now()}@admin.davintercollege.local`;

    const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      app_metadata: { role: "admin" },
      user_metadata: { full_name: fullName },
    });

    if (authErr || !createdAuth.user) {
      return NextResponse.json(
        { error: authErr?.message ?? "Failed to create admin auth user." },
        { status: 400 }
      );
    }

    const userId = createdAuth.user.id;

    const { error: profileErr } = await admin.from("profiles").insert({
      id: userId,
      role: "admin",
      full_name: fullName,
      username,
      mobile_number: mobileNumber,
      email: email || null,
      status: "active",
    });

    if (profileErr) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: profileErr.message }, { status: 400 });
    }

    const { error: adminRowErr } = await admin.from("admins").insert({
      profile_id: userId,
      designation: designation || "Super Admin",
      department: "Administration",
      is_super_admin: true,
    });

    if (adminRowErr) {
      await admin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: adminRowErr.message }, { status: 400 });
    }

    await admin.from("audit_logs").insert({
      actor_profile_id: userId,
      actor_role: "admin",
      action: "ADMIN_INITIAL_SETUP",
      entity_type: "admins",
      entity_id: userId,
      details: { username, designation },
    });

    return NextResponse.json({
      ok: true,
      message: "Initial Admin account created securely. You can now sign in.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to complete setup." },
      { status: 500 }
    );
  }
}
