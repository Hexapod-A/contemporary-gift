// Signed links that bring an abandoned cart back: /cart?restore=<token>.
// The token names the saved cart and an expiry, signed with HMAC-SHA256 so it can't be forged.
import { createHmac, timingSafeEqual } from "node:crypto";

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");

export function signCartToken(cartId: string, secret: string, ttlSeconds = 60 * 60 * 24 * 14, now = Date.now()): string {
  if (!secret) throw new Error("missing secret");
  const payload = b64(JSON.stringify({ c: cartId, e: Math.floor(now / 1000) + ttlSeconds }));
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

/** Returns the cart id when the token is genuine and unexpired, otherwise null. */
export function verifyCartToken(token: string | null | undefined, secret: string, now = Date.now()): string | null {
  if (!token || !secret) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const want = createHmac("sha256", secret).update(payload).digest();
  let got: Buffer;
  try { got = Buffer.from(sig, "base64url"); } catch { return null; }
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const { c, e } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof c !== "string" || typeof e !== "number" || e * 1000 < now) return null;
    return c;
  } catch {
    return null;
  }
}

/** The secret used for cart links: CART_TOKEN_SECRET, or CRON_SECRET if that is all that is set. */
export const cartTokenSecret = () => process.env.CART_TOKEN_SECRET || process.env.CRON_SECRET || "";
