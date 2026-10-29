// Unit tests for the automations: stock, low-stock alerts, cart links, chat answers, SMS numbers.
// Run with `npm test` (uses tsx to load TypeScript).
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyOrder, crossing, decrement, stockLabel, stockState } from "../lib/stock";
import { signCartToken, verifyCartToken } from "../lib/cart-token";
import { cleanLines, isDue } from "../lib/carts";
import { matchTopic, reply } from "../lib/chatbot";
import { faqs } from "../data/faq";
import { normalizeNgPhone } from "../lib/notify/sms";
import { abandonedCartEmail, orderConfirmationEmail, orderNumber } from "../lib/notify/templates";
import { sendEmail } from "../lib/notify/email";

test("stock goes down by the paid quantity and never below zero", () => {
  assert.equal(decrement(10, 3), 7);
  assert.equal(decrement(2, 5), 0);
  const changes = applyOrder(
    [{ id: 1, name: "Ribena", stock: 10 }, { id: 2, name: "Walkers", stock: 3 }],
    [{ id: 1, qty: 2 }, { id: 1, qty: 1 }, { id: 2, qty: 9 }, { id: 99, qty: 1 }],
  );
  assert.deepEqual(changes.map((c) => [c.id, c.before, c.after]), [[1, 10, 7], [2, 3, 0]]);
});

test("low-stock alert fires once, when stock first drops to the threshold, and when it runs out", () => {
  assert.equal(crossing(8, 5, 5), "low");
  assert.equal(crossing(6, 2, 5), "low");
  assert.equal(crossing(5, 4, 5), null); // already low: no repeat alert
  assert.equal(crossing(9, 7, 5), null);
  assert.equal(crossing(3, 0, 5), "out");
  assert.equal(crossing(0, 0, 5), null);
  const [c] = applyOrder([{ id: 7, name: "Buldak", stock: 6, threshold: 5 }], [{ id: 7, qty: 1 }]);
  assert.equal(c.alert, "low");
  const [d] = applyOrder([{ id: 7, name: "Buldak", stock: 12, threshold: 10 }], [{ id: 7, qty: 3 }]);
  assert.equal(d.alert, "low");
});

test("product labels: Only X left / Out of stock", () => {
  assert.equal(stockLabel(0), "Out of stock");
  assert.equal(stockLabel(3), "Only 3 left");
  assert.equal(stockLabel(5), "Only 5 left");
  assert.equal(stockLabel(6), null);
  assert.equal(stockLabel(8, 10), "Only 8 left");
  assert.equal(stockState(-2).kind, "out");
});

test("cart restore link: valid, tamper-proof, expires", () => {
  const now = Date.UTC(2026, 9, 29);
  const t = signCartToken("cart-123", "s3cret", 3600, now);
  assert.equal(verifyCartToken(t, "s3cret", now + 1000), "cart-123");
  assert.equal(verifyCartToken(t, "other", now), null);
  assert.equal(verifyCartToken(t, "s3cret", now + 3601_000), null);
  const [p, s] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ c: "cart-999", e: 9999999999 })).toString("base64url");
  assert.equal(verifyCartToken(`${forged}.${s}`, "s3cret", now), null);
  assert.equal(verifyCartToken(`${p}.x${s.slice(1)}`, "s3cret", now), null);
  assert.equal(verifyCartToken("garbage", "s3cret", now), null);
});

test("abandoned cart is due once, between 1 and 24 hours", () => {
  const now = Date.UTC(2026, 9, 29, 12);
  const items = [{ id: 1, slug: "a", name: "Ribena", price: 8000, image: "/x.jpg", qty: 2 }];
  const at = (h: number) => new Date(now - h * 3_600_000).toISOString();
  assert.equal(isDue({ items, updated_at: at(0.5), reminded_at: null, recovered_at: null }, now, 1, 24), false);
  assert.equal(isDue({ items, updated_at: at(2), reminded_at: null, recovered_at: null }, now, 1, 24), true);
  assert.equal(isDue({ items, updated_at: at(25), reminded_at: null, recovered_at: null }, now, 1, 24), false);
  assert.equal(isDue({ items, updated_at: at(2), reminded_at: at(1), recovered_at: null }, now, 1, 24), false);
  assert.equal(isDue({ items, updated_at: at(2), reminded_at: null, recovered_at: at(1) }, now, 1, 24), false);
  assert.equal(isDue({ items: [], updated_at: at(2), reminded_at: null, recovered_at: null }, now, 1, 24), false);
  assert.equal(cleanLines([{ id: "x" }, { id: 2, name: "A", price: 5, qty: 0 }]).length, 1);
});

test("chatbot answers 'do you deliver?' with the delivery FAQ", () => {
  const delivery = faqs.find((f) => f.q.includes("DELIVERY"))!;
  for (const q of ["do you deliver?", "Do you offer delivery", "can you ship to Abuja", "delivary to lekki?", "Do you do home delivery"]) {
    assert.equal(reply(q).text, delivery.a, q);
  }
});

test("chatbot matches every FAQ by its own question and common wording", () => {
  for (const f of faqs) assert.equal(reply(f.q).text.startsWith(f.a), true, f.q);
  const expect: [string, string][] = [
    ["are your products original?", "authentic"],
    ["is it fake", "authentic"],
    ["where are your products from", "origin"],
    ["do you sell retail or only wholesale", "retail"],
    ["what do you sell", "products"],
    ["when do you restock", "restock"],
    ["do you have pringles in stock", "availability"],
    ["what time do you open on saturday", "hours"],
    ["opening hours", "hours"],
    ["where are you located", "location"],
    ["how can I contact you", "contact"],
    ["whats your phone number", "contact"],
    ["can i pay with card", "payment"],
  ];
  for (const [q, topic] of expect) assert.equal(matchTopic(q).topic, topic, q);
  assert.match(reply("what are your opening hours").text, /MONDAY – FRIDAY: 8:00 AM – 6:00 PM/);
  assert.equal(reply("asdf qwerty").topic, "fallback");
  assert.equal(reply("asdf qwerty").showContact, true);
  assert.equal(reply("hello").topic, "greeting");
});

test("Nigerian phone numbers are put in SMS format", () => {
  assert.equal(normalizeNgPhone("0801 234 5678"), "2348012345678");
  assert.equal(normalizeNgPhone("+234 901 128 6345"), "2349011286345");
  assert.equal(normalizeNgPhone("2348012345678"), "2348012345678");
  assert.equal(normalizeNgPhone("12345"), null);
});

test("order email has the order number, items and Naira total", () => {
  const m = orderConfirmationEmail({
    orderNumber: orderNumber(42, "ref"), reference: "cg_123", customerName: "Ada Obi", email: "a@b.ng", phone: "0801", address: "Lagos",
    lines: [{ name: "Ribena Blackcurrant 1.5L", qty: 2, unitPrice: 8000 }], subtotal: 16000, delivery: 3500, total: 19500,
  });
  assert.match(m.subject, /CG-000042/);
  assert.match(m.html, /Ribena Blackcurrant 1\.5L/);
  assert.match(m.html, /₦19,500\.00/);
  assert.match(m.html, /#e0457b/);
  assert.match(abandonedCartEmail("Ada", [{ name: "X <b>", qty: 1, unitPrice: 5 }], "https://x/cart?restore=t").html, /X &lt;b&gt;/);
});

test("email is skipped (not thrown) when keys are missing", async () => {
  delete process.env.RESEND_API_KEY;
  const r = await sendEmail("a@b.ng", "s", "<p>x</p>");
  assert.equal(r.skipped, true);
});
