import { NextResponse } from "next/server";
import { fail, requireStaff } from "@/lib/admin/server";
import { slugify } from "@/lib/admin/types";

export const dynamic = "force-dynamic";
const BUCKET = "product-images";
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

// Product photo upload into the Supabase Storage bucket "product-images" (public).
// The browser shrinks photos to 1200px JPEG first, so phone photos stay small.
export async function POST(req: Request) {
  const ctx = await requireStaff(req, "products");
  if (ctx instanceof NextResponse) return ctx;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return fail(400, "No photo received.");
  const ext = TYPES[file.type];
  if (!ext) return fail(400, "Use a JPG, PNG or WebP photo.");
  if (file.size > 4 * 1024 * 1024) return fail(400, "Photo is too large (max 4 MB).");
  const name = slugify(String(form?.get("name") || "product")) || "product";
  const path = `products/${Date.now()}-${name}.${ext}`;
  const { error } = await ctx.db.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) return fail(500, `Upload failed: ${error.message}. Check that the "${BUCKET}" bucket exists (run the admin migration).`);
  const { data } = ctx.db.storage.from(BUCKET).getPublicUrl(path);
  return NextResponse.json({ ok: true, url: data.publicUrl });
}
