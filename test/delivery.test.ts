// Chowdeck delivery: signed quotes, settings merge, status words, webhook signatures.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { addressHash, isFreeDelivery, orderStatusFor, readQuote, signQuote, type QuoteClaims } from "../lib/delivery";
import { DEFAULT_DELIVERY, hasPickup, mergeDelivery, pickupProblems } from "../lib/delivery-settings";
import { canCancelDelivery, canRedeliver, customerDeliveryLabel, deliveryStage, needsBooking, stepIndex } from "../lib/delivery-status";
import { maskKey, verifyChowdeckSignature } from "../lib/chowdeck";

const claims = (over: Partial<QuoteClaims> = {}): QuoteClaims => ({
  v: 1, p: "chowdeck", fid: "18987", ck: 210000, cc: 210000, sk: 1_500_000, ah: addressHash("12 Allen Avenue, Ikeja"),
  lat: null, lng: null, iat: Date.now(), exp: Date.now() + 15 * 60_000, ...over,
});

test("quote token: valid token gives back the fee", () => {
  const r = readQuote(signQuote(claims()), { subtotalKobo: 1_500_000, address: "12 Allen Avenue,  ikeja " });
  assert.equal(r.ok, true);
  if (r.ok) { assert.equal(r.claims.ck, 210000); assert.equal(r.claims.fid, "18987"); }
});

test("quote token: tampered fee, other cart or other address are refused", () => {
  const tok = signQuote(claims());
  const [body, sig] = tok.split(".");
  const forged = Buffer.from(JSON.stringify({ ...claims(), ck: 100 })).toString("base64url");
  assert.deepEqual(readQuote(`${forged}.${sig}`, { subtotalKobo: 1_500_000, address: "12 Allen Avenue, Ikeja" }), { ok: false, error: "bad_signature" });
  assert.deepEqual(readQuote(`${body}.${sig}`, { subtotalKobo: 1_400_000, address: "12 Allen Avenue, Ikeja" }), { ok: false, error: "cart_changed" });
  assert.deepEqual(readQuote(tok, { subtotalKobo: 1_500_000, address: "5 Other Road, Yaba" }), { ok: false, error: "address_changed" });
  assert.deepEqual(readQuote(undefined, { subtotalKobo: 1, address: "x" }), { ok: false, error: "missing" });
});

test("quote token: too old when the payment comes back is refused", () => {
  const old = signQuote(claims({ iat: Date.now() - 25 * 3_600_000 }));
  assert.deepEqual(readQuote(old, { subtotalKobo: 1_500_000, address: "12 Allen Avenue, Ikeja" }), { ok: false, error: "expired" });
});

test("free delivery threshold matches the old flat-fee rule", () => {
  assert.equal(isFreeDelivery(100000, { freeDeliveryFrom: 100000 }), true);
  assert.equal(isFreeDelivery(99999, { freeDeliveryFrom: 100000 }), false);
  assert.equal(isFreeDelivery(0, { freeDeliveryFrom: 100000 }), false);
});

test("delivery settings merge ignores junk and keeps defaults", () => {
  const m = mergeDelivery({ chowdeckEnabled: "yes", pickupLat: "6.55", pickupLng: "abc", quoteMinutes: 999, lowBalanceAlert: "5000", pickupAddress: "  1 Road, Lagos " });
  assert.equal(m.chowdeckEnabled, true);
  assert.equal(m.pickupLat, 6.55);
  assert.equal(m.pickupLng, null);
  assert.equal(m.quoteMinutes, DEFAULT_DELIVERY.quoteMinutes);
  assert.equal(m.lowBalanceAlert, 5000);
  assert.equal(m.pickupAddress, "1 Road, Lagos");
  assert.equal(hasPickup(m), true);
  assert.deepEqual(pickupProblems(m), ["pickup phone"]);
  assert.equal(hasPickup(DEFAULT_DELIVERY), false);
});

test("status words and which actions are allowed", () => {
  assert.equal(deliveryStage("preparing"), "finding_rider");
  assert.equal(deliveryStage("picked"), "on_the_way");
  assert.equal(deliveryStage("in_transit"), "on_the_way");
  assert.equal(deliveryStage("completed"), "delivered");
  assert.equal(deliveryStage("success"), "delivered");
  assert.equal(deliveryStage("rejected"), "cancelled");
  assert.equal(deliveryStage("wallet_low"), "wallet_low");
  assert.equal(customerDeliveryLabel("awaiting_pickup"), "Rider is picking up your order");
  assert.equal(stepIndex("arrived"), 2);
  assert.equal(canCancelDelivery("preparing"), true);
  assert.equal(canCancelDelivery("in_transit"), false);
  assert.equal(canRedeliver("cancelled"), true);
  assert.equal(needsBooking("booking_failed"), true);
  assert.equal(needsBooking("wallet_low"), true);
  assert.equal(needsBooking("preparing"), false);
});

test("order status follows the delivery", () => {
  assert.equal(orderStatusFor("picked", "paid"), "shipped");
  assert.equal(orderStatusFor("completed", "shipped"), "delivered");
  assert.equal(orderStatusFor("preparing", "paid"), null);
  assert.equal(orderStatusFor("completed", "refunded"), null);
});

test("webhook signature: hex HMAC-SHA256 of the raw body", () => {
  const body = JSON.stringify({ category: "ORDER_PICKED_UP", payload: { reference: "CG-1", status: "picked" } });
  const sig = createHmac("sha256", "whsec_test").update(body).digest("hex");
  assert.equal(verifyChowdeckSignature(body, sig, "whsec_test"), true);
  assert.equal(verifyChowdeckSignature(body + " ", sig, "whsec_test"), false);
  assert.equal(verifyChowdeckSignature(body, null, "whsec_test"), false);
  assert.equal(verifyChowdeckSignature(body, sig, ""), false);
});

test("API key is only ever shown masked", () => {
  assert.equal(maskKey("sk_live_abcdef1234"), "••••1234");
  assert.equal(maskKey(""), "");
});
