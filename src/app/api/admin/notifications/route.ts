import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .in("recipient_role", ["admin", "all"])
    .order("created_at", { ascending: false })
    .limit(20);

  return NextResponse.json({ notifications: data ?? [] });
}

export async function PATCH() {
  const guard = await requireAdminApi();
  if (guard.errorResponse) return guard.errorResponse;

  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ is_read: true })
    .in("recipient_role", ["admin", "all"])
    .eq("is_read", false);

  return NextResponse.json({ ok: true });
}
