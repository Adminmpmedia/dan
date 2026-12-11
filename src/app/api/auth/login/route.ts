import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const identifier = String(body.identifier ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const portal = body.portal === "admin" ? "admin" : "teacher";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Username/Email and password are required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Look up by username (case-insensitive) or email
    const { data: profile, error: profileErr } = await admin
      .from("profiles")
      .select("id, role, status, full_name, username, email")
      .or(`username.ilike.${identifier},email.ilike.${identifier}`)
      .limit(1)
      .maybeSingle();

    if (profileErr || !profile) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    // Strict portal separation
    if (profile.role !== portal) {
      return NextResponse.json(
        {
          error:
            portal === "admin"
              ? "Access denied. Teachers cannot log in to the Admin Panel."
              : "Administrators must log in through the Admin Portal.",
        },
        { status: 403 }
      );
    }

    // Check status before issuing session
    if (profile.status === "pending") {
      return NextResponse.json(
        {
          error: "Your registration is waiting for Admin approval.",
          code: "PENDING_APPROVAL",
        },
        { status: 403 }
      );
    }

    if (profile.status === "rejected") {
      return NextResponse.json(
        { error: "Your teacher registration request was rejected by the Admin." },
        { status: 403 }
      );
    }

    if (profile.status !== "active") {
      return NextResponse.json(
        { error: "Your account is currently deactivated. Please contact the Admin." },
        { status: 403 }
      );
    }

    if (portal === "teacher") {
      const { data: teacherRow } = await admin
        .from("teachers")
        .select("id, is_active")
        .eq("profile_id", profile.id)
        .maybeSingle();

      if (!teacherRow || !teacherRow.is_active) {
        return NextResponse.json(
          { error: "Your teacher account is inactive. Please contact the Admin." },
          { status: 403 }
        );
      }
    }

    const { data: authUserData, error: getUserErr } =
      await admin.auth.admin.getUserById(profile.id);

    if (getUserErr || !authUserData.user?.email) {
      return NextResponse.json(
        { error: "Authentication record not found. Contact Admin." },
        { status: 401 }
      );
    }

    const supabase = await createClient();
    const { data: signInData, error: signInErr } =
      await supabase.auth.signInWithPassword({
        email: authUserData.user.email,
        password,
      });

    if (signInErr || !signInData.session) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    await admin.from("audit_logs").insert({
      actor_profile_id: profile.id,
      actor_role: profile.role,
      action: `${portal.toUpperCase()}_LOGIN`,
      entity_type: "auth",
      entity_id: profile.id,
      details: { username: profile.username },
    });

    return NextResponse.json({
      ok: true,
      role: profile.role,
      redirectTo: portal === "admin" ? "/admin" : "/teacher",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed." },
      { status: 500 }
    );
  }
}
