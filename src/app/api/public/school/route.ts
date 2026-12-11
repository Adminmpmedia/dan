import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("school_settings")
      .select("school_name, tagline, logo_url, allow_teacher_self_signup, address")
      .limit(1)
      .single();

    if (error) {
      return NextResponse.json({
        school_name: "D.A.V Inter College",
        tagline: "Excellence in Education & Character Building",
        logo_url: "/images/dav-logo.png",
        allow_teacher_self_signup: true,
        address: "Muzaffarnagar, Uttar Pradesh",
      });
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({
      school_name: "D.A.V Inter College",
      tagline: "Excellence in Education & Character Building",
      logo_url: "/images/dav-logo.png",
      allow_teacher_self_signup: true,
      address: "Muzaffarnagar, Uttar Pradesh",
    });
  }
}
