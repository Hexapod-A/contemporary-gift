// Demo mode (no Supabase keys): the admin panel runs on the demo products with sample orders,
// customers and carts. Every change is kept in this browser's localStorage only.
import { categories as demoCategories, products as demoProducts } from "@/data/products";
import { faqs as demoFaqs } from "@/data/faq";
import { site } from "@/lib/site";
import { mergePrivate, pickEditable, type EditableSite, type PrivateSettings } from "@/lib/site-merge";
import { nairaToKobo } from "./money";
import type { DeliverySettings } from "@/lib/delivery-settings";
import type { ACart, ACategory, ACustomer, AFaq, AOrder, AProduct } from "./types";

export const DEMO_LOGIN = { email: "admin@demo", password: "demo1234" };
const KEY = "cg-admin-demo-v1";
const AUTH = "cg-admin-demo-auth";

export type DemoDb = {
  products: AProduct[]; categories: ACategory[]; orders: AOrder[]; customers: ACustomer[]; carts: ACart[];
  faqs: AFaq[]; site: EditableSite; private: PrivateSettings; seededAt: number;
  delivery?: DeliverySettings;
};

const HOUR = 3_600_000;
const NAMES = [
  ["Adaeze Okafor", "adaeze.okafor@example.com", "0803 555 0101", "14 Admiralty Way, Lekki"],
  ["Tunde Bakare", "tunde.bakare@example.com", "0812 555 0102", "3 Ogunlana Drive, Surulere"],
  ["Chioma Eze", "chioma.eze@example.com", "0705 555 0103", "22 Awolowo Road, Ikoyi"],
  ["Ibrahim Musa", "ibrahim.musa@example.com", "0909 555 0104", "8 Allen Avenue, Ikeja"],
  ["Funke Adeyemi", "funke.adeyemi@example.com", "0816 555 0105", "5 Gbagada Expressway, Gbagada"],
  ["Emeka Nwosu", "emeka.nwosu@example.com", "0802 555 0106", "11 Herbert Macaulay Way, Yaba"],
];

function seed(now = Date.now()): DemoDb {
  const products: AProduct[] = demoProducts.map((p) => ({
    id: p.id, slug: p.slug, name: p.name, category: p.category, priceKobo: nairaToKobo(p.price),
    oldPriceKobo: p.oldPrice == null ? null : nairaToKobo(p.oldPrice), image: p.image, rating: p.rating, description: p.description,
    tags: [...p.tags], stock: p.stock, lowStockThreshold: p.lowStockThreshold ?? 5, active: true, createdAt: null,
  }));
  const customers: ACustomer[] = NAMES.map(([fullName, email, phone], i) => ({
    id: `demo-user-${i + 1}`, email, fullName, phone, role: "customer", disabled: false,
    createdAt: new Date(now - (i * 2 + 1) * 24 * HOUR).toISOString(), orderCount: 0, totalKobo: 0,
  }));
  customers.unshift({ id: "demo-admin", email: DEMO_LOGIN.email, fullName: "Demo Admin", phone: "", role: "admin", disabled: false, createdAt: new Date(now - 30 * 24 * HOUR).toISOString(), orderCount: 0, totalKobo: 0 });
  const statuses = ["paid", "processing", "paid", "shipped", "delivered", "delivered", "pending", "paid", "cancelled", "delivered", "shipped", "delivered"];
  const ages = [0.5, 2, 5, 20, 30, 50, 3, 75, 100, 130, 150, 200];
  const orders: AOrder[] = statuses.map((status, i) => {
    const c = NAMES[i % NAMES.length];
    const picks = [products[i % products.length], products[(i * 3 + 2) % products.length]];
    const items = picks.map((p, j) => ({ name: p.name, qty: 1 + ((i + j) % 3), unitPriceKobo: p.priceKobo }));
    const sub = items.reduce((n, it) => n + it.unitPriceKobo * it.qty, 0);
    const fee = sub >= site.freeDeliveryFrom * 100 ? 0 : site.deliveryFee * 100;
    const created = new Date(now - ages[i] * HOUR).toISOString();
    const id = 1012 - i;
    return {
      id, reference: `demo_${id}`, orderNumber: `CG-${String(id).padStart(6, "0")}`, email: c[1], customerName: c[0], phone: c[2], address: c[3],
      amountKobo: sub + fee, status, createdAt: created, paidAt: status === "pending" ? null : created, userId: `demo-user-${(i % NAMES.length) + 1}`, items,
      delivery: demoDelivery(status, i, fee, created),
    };
  });
  for (const cu of customers) {
    const mine = orders.filter((o) => o.userId === cu.id);
    cu.orderCount = mine.length;
    cu.totalKobo = mine.filter((o) => !["pending", "cancelled", "refunded"].includes(o.status)).reduce((n, o) => n + o.amountKobo, 0);
  }
  const cartOf = (i: number, hoursAgo: number, reminded: boolean): ACart => {
    const c = NAMES[i];
    const lines = [products[(i + 4) % products.length], products[(i + 7) % products.length]].map((p, j) => ({ name: p.name, qty: j + 1, priceKobo: p.priceKobo }));
    return {
      id: `demo-cart-${i}`, email: c[1], customerName: c[0], lines, totalKobo: lines.reduce((n, l) => n + l.priceKobo * l.qty, 0),
      updatedAt: new Date(now - hoursAgo * HOUR).toISOString(), remindedAt: reminded ? new Date(now - (hoursAgo - 20) * HOUR).toISOString() : null, recoveredAt: null,
    };
  };
  return {
    products, customers, orders,
    categories: demoCategories.map((c, i) => ({ id: i + 1, slug: c.slug, name: c.name })),
    carts: [cartOf(1, 3, false), cartOf(3, 9, false), cartOf(5, 30, true)],
    faqs: demoFaqs.map((f) => ({ ...f })),
    site: pickEditable(site),
    private: mergePrivate({ lowStockDefault: 5 }),
    seededAt: now,
  };
}

/** Sample delivery details so the Orders screen shows what Chowdeck orders look like. */
function demoDelivery(status: string, i: number, feeKobo: number, at: string): AOrder["delivery"] {
  if (status === "pending" || status === "cancelled") return null;
  const map: Record<string, string> = { paid: i === 7 ? "booking_failed" : "preparing", processing: "awaiting_pickup", shipped: "in_transit", delivered: "completed" };
  const ds = map[status] ?? "preparing";
  return {
    provider: "chowdeck", status: ds, feeKobo, costKobo: feeKobo || 180000, feeId: String(18900 + i), deliveryId: ds === "booking_failed" ? null : String(3100 + i),
    reference: ds === "booking_failed" ? null : `demo_${1012 - i}`, trackingUrl: null,
    error: ds === "booking_failed" ? "Insufficient wallet balance" : null, note: null, lat: null, lng: null, updatedAt: at,
    events: [{ status: ds, at, source: "demo" }],
  };
}

export function loadDemo(): DemoDb {
  if (typeof window === "undefined") return seed();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch { /* reseed */ }
  const db = seed();
  saveDemo(db);
  return db;
}
export function saveDemo(db: DemoDb) {
  try { window.localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { throw new Error("Browser storage is full. Use a smaller photo, or reset the demo."); }
}
export function resetDemo() { window.localStorage.removeItem(KEY); }

export const demoSignedIn = () => typeof window !== "undefined" && window.localStorage.getItem(AUTH) === "1";
export function demoSignIn(email: string, password: string): boolean {
  if (email.trim().toLowerCase() !== DEMO_LOGIN.email || password !== DEMO_LOGIN.password) return false;
  window.localStorage.setItem(AUTH, "1");
  return true;
}
export const demoSignOut = () => window.localStorage.removeItem(AUTH);
