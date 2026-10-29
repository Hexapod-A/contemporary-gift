import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/admin/server";

export const dynamic = "force-dynamic";

// Who is signed in, and are they allowed in the admin panel?
export async function GET(req: Request) {
  const ctx = await requireStaff(req, "dashboard");
  if (ctx instanceof NextResponse) return ctx;
  return NextResponse.json({ ok: true, me: { email: ctx.user.email ?? "", role: ctx.role, demo: false } });
}
