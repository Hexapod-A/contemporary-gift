import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";
import { cartTokenSecret, verifyCartToken } from "@/lib/cart-token";
import { cleanLines } from "@/lib/carts";
import { getSupabaseAdmin } from "@/lib/supabase";

// The reminder email links to /cart?restore=<token>; the cart page calls this to get the items back.
// Prices and images are refreshed from the current catalogue; products no longer sold are dropped.
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  const cartId = verifyCartToken(token, cartTokenSecret());
  if (!cartId) return NextResponse.json({ ok: false, error: "This link has expired." }, { status: 400 });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ ok: false }, { status: 503 });
  const { data: cart } = await db.from("carts").select("items").eq("id", cartId).maybeSingle();
  if (!cart) return NextResponse.json({ ok: false, error: "Cart not found." }, { status: 404 });
  const catalog = await getProducts();
  const items = cleanLines(cart.items)
    .map((l) => {
      const p = catalog.find((x) => x.id === l.id);
      return p ? { id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.image, qty: l.qty } : null;
    })
    .filter(Boolean);
  return NextResponse.json({ ok: true, items });
}
