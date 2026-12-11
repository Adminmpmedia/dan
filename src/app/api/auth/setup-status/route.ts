import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const admin = createAdminClient();
    const { count, error } = await admin
      .from("admins")
      .select("id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json({ initialized: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ initialized: (count ?? 0) > 0 });
  } catch (err) {
    return NextResponse.json(
      {
        initialized: false,
        missingSecretKey: true,
        error: err instanceof Error ? err.message : "Server configuration error",
      },
      { status: 500 }
    );
  }
}
