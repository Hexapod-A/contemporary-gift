// Admin panel: role guard, kobo price handling, settings fallback and dashboard sums.
import { test } from "node:test";
import assert from "node:assert/strict";
import { canOpenAdmin, canUseArea, isOrderStatus } from "../lib/admin/roles";
import { formatKobo, koboToInput, koboToNaira, nairaToKobo, parseNairaToKobo } from "../lib/admin/money";
import { mergePrivate, mergeSite, telLink, whatsappLink } from "../lib/site-merge";
import { computeDashboard, lagosDayStart } from "../lib/admin/dashboard";
import { site } from "../lib/site";
import { deliveryFor } from "../lib/pricing";
import type { AOrder, AProduct } from "../lib/admin/types";

test("role guard: only enabled admin/staff open the panel", () => {
  assert.equal(canOpenAdmin({ role: "admin" }), true);
  assert.equal(canOpenAdmin({ role: "staff" }), true);
  assert.equal(canOpenAdmin({ role: "customer" }), false);
  assert.equal(canOpenAdmin({ role: "admin", disabled: true }), false);
  assert.equal(canOpenAdmin(null), false);
  assert.equal(canOpenAdmin({ role: "ADMIN" }), false);
  assert.equal(canOpenAdmin({}), false);
});

test("role guard: users and settings are admin-only", () => {
  assert.equal(canUseArea({ role: "staff" }, "products"), true);
  assert.equal(canUseArea({ role: "staff" }, "orders"), true);
  assert.equal(canUseArea({ role: "staff" }, "customers"), false);
  assert.equal(canUseArea({ role: "staff" }, "settings"), false);
  assert.equal(canUseArea({ role: "admin" }, "customers"), true);
  assert.equal(canUseArea({ role: "customer" }, "dashboard"), false);
  assert.equal(isOrderStatus("shipped"), true);
  assert.equal(isOrderStatus("lost"), false);
});

test("prices typed in Naira become exact kobo", () => {
  assert.equal(parseNairaToKobo("8000"), 800000);
  assert.equal(parseNairaToKobo("₦2,916.67"), 291667);
  assert.equal(parseNairaToKobo("2916.6"), 291660);
  assert.equal(parseNairaToKobo(" 1,234,567.05 "), 123456705);
  assert.equal(parseNairaToKobo("0"), 0);
  assert.equal(parseNairaToKobo(19.99), 1999);
  for (const bad of ["", "abc", "-5", "1.234", "12..5", "1e5"]) assert.equal(parseNairaToKobo(bad), null, bad);
  assert.equal(koboToNaira(291667), 2916.67);
  assert.equal(nairaToKobo("2916.67"), 291667);
  assert.equal(nairaToKobo(0.1 + 0.2), 30);
  assert.equal(koboToInput(800000), "8000");
  assert.equal(koboToInput(291660), "2916.60");
  assert.equal(formatKobo(291667), "₦2,916.67");
});

test("saved settings lay over lib/site.ts, bad values are ignored", () => {
  const m = mergeSite({ phone: "0801 234 5678", deliveryFee: "2000", hours: ["MON: 9-5", " "], socials: { instagram: "https://instagram.com/cg", tiktok: "x" }, name: "Hacked", freeDeliveryFrom: -1 });
  assert.equal(m.phone, "0801 234 5678");
  assert.equal(m.deliveryFee, 2000);
  assert.deepEqual(m.hours, ["MON: 9-5"]);
  assert.equal(m.socials.instagram, "https://instagram.com/cg");
  assert.equal("tiktok" in m.socials, false);
  assert.equal(m.name, site.name);
  assert.equal(m.freeDeliveryFrom, site.freeDeliveryFrom);
  assert.deepEqual(mergeSite(null), site);
  assert.equal(deliveryFor(5000, m), 2000);
  assert.equal(deliveryFor(5000), site.deliveryFee);
  assert.equal(whatsappLink("0801 234 5678"), "https://wa.me/2348012345678");
  assert.equal(telLink("0801 234 5678"), "tel:+2348012345678");
  assert.equal(whatsappLink(""), "");
  assert.deepEqual(mergePrivate({ lowStockDefault: "7", alertEmail: "a@b.co" }), { lowStockDefault: 7, alertEmail: "a@b.co", alertPhone: "" });
});

test("dashboard sums paid orders in Lagos days", () => {
  const now = Date.UTC(2026, 9, 29, 12, 0); // 1 PM Lagos
  assert.equal(new Date(lagosDayStart(now)).toISOString(), "2026-10-28T23:00:00.000Z");
  const o = (id: number, hoursAgo: number, status: string, kobo: number): AOrder => ({
    id, reference: "r" + id, orderNumber: "CG-" + id, email: "x@y.z", customerName: "", phone: "", address: "", amountKobo: kobo, status,
    createdAt: new Date(now - hoursAgo * 3_600_000).toISOString(), paidAt: null, userId: null, items: [],
  });
  const p = (id: number, stock: number): AProduct => ({ id, slug: "p" + id, name: "P" + id, category: "", priceKobo: 100, oldPriceKobo: null, image: "", rating: 5, description: "", tags: [], stock, lowStockThreshold: 5, active: true });
  const d = computeDashboard([p(1, 2), p(2, 50), p(3, 0)], [o(1, 1, "paid", 500000), o(2, 2, "pending", 900000), o(3, 30, "delivered", 250000), o(4, 24 * 8, "paid", 100)], [{ createdAt: new Date(now - 86_400_000).toISOString() }], [], now);
  assert.equal(d.todayKobo, 500000);
  assert.equal(d.todayOrders, 1);
  assert.equal(d.weekKobo, 750000);
  assert.equal(d.newCustomers, 1);
  assert.deepEqual(d.lowStock.map((x) => x.id), [3, 1]);
});
