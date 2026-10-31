"use client";
// One set of calls for every admin screen. With Supabase: the /api/admin routes, signed with the
// user's access token (the server checks the role on every call). Without: the demo store.
import { getSupabase, hasSupabase } from "@/lib/supabase";
import { mergePrivate, type EditableSite, type PrivateSettings } from "@/lib/site-merge";
import { mergeDelivery, type DeliverySettings } from "@/lib/delivery-settings";
import { computeDashboard, type Dashboard } from "./dashboard";
import { loadDemo, saveDemo, type DemoDb } from "./demo";
import { isOrderStatus, isRole, type Role } from "./roles";
import { slugify, type ACart, type ACategory, type ACustomer, type AFaq, type AOrder, type AProduct } from "./types";

export const DEMO = !hasSupabase;

async function token(): Promise<string> {
  const sb = getSupabase();
  const { data } = (await sb?.auth.getSession()) ?? { data: { session: null } };
  if (!data.session) throw new Error("Please sign in again.");
  return data.session.access_token;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${await token()}` };
  if (init.body && !(init.body instanceof FormData)) headers["Content-Type"] = "application/json";
  const res = await fetch(path, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) }, cache: "no-store" });
  const json = await res.json().catch(() => ({ ok: false, error: `Server error (${res.status})` }));
  if (!res.ok || json.ok === false) throw new Error(json.error || `Request failed (${res.status})`);
  return json as T;
}

const tick = () => new Promise((r) => setTimeout(r, 120));
function demo<T>(fn: (db: DemoDb) => T): Promise<T> {
  return tick().then(() => {
    const db = loadDemo();
    const out = fn(db);
    saveDemo(db);
    return out;
  });
}

export type ChowdeckStatus = {
  keySet: boolean; keySource: "admin" | "env" | null; keyHint: string; webhookSecretSet: boolean; secretSource: "admin" | "env" | null;
  envKeySet: boolean; baseUrl: string; blocker: string | null; missing: string[];
  wallet: { balanceKobo: number; low: boolean } | { error: string } | null;
  history: { at: string | null; reason: string; amountKobo: number; balanceKobo: number | null; category: string }[];
  account: { account_name?: string; account_number?: string; bank_name?: string } | null;
  webhookUrl: string;
};
export type DeliveryBundle = { settings: DeliverySettings; chowdeck: ChowdeckStatus | null };
export type DeliveryAction = "book" | "refresh" | "cancel" | "redelivery_quote" | "redelivery";
const DEMO_DELIVERY_MSG = "Demo mode: Chowdeck isn't called. On the live shop (with the database connected) this button talks to Chowdeck.";

export type ContentBundle = { site: EditableSite; faqs: AFaq[]; private: PrivateSettings | null };

export const adminApi = {
  me: (): Promise<{ email: string; role: Role }> => call<{ me: { email: string; role: Role } }>("/api/admin/me").then((r) => r.me),

  dashboard: (): Promise<Dashboard> =>
    DEMO ? demo((db) => computeDashboard(db.products, db.orders, db.customers, db.carts))
      : call<{ dashboard: Dashboard }>("/api/admin/dashboard").then((r) => r.dashboard),

  products: (): Promise<AProduct[]> =>
    DEMO ? demo((db) => [...db.products].sort((a, b) => b.id - a.id)) : call<{ products: AProduct[] }>("/api/admin/products").then((r) => r.products),

  saveProduct: (p: AProduct | Omit<AProduct, "id">): Promise<AProduct> =>
    DEMO
      ? demo((db) => {
          const slug = slugify((p as AProduct).slug || p.name);
          if (db.products.some((x) => x.slug === slug && x.id !== (p as AProduct).id)) throw new Error("Another product already uses this name/link. Change the name or link.");
          if ("id" in p && p.id) {
            const i = db.products.findIndex((x) => x.id === p.id);
            db.products[i] = { ...p, slug } as AProduct;
            return db.products[i];
          }
          const created = { ...p, slug, id: Math.max(0, ...db.products.map((x) => x.id)) + 1, createdAt: new Date().toISOString() } as AProduct;
          db.products.push(created);
          return created;
        })
      : call<{ product: AProduct }>("/api/admin/products", { method: "POST", body: JSON.stringify(p) }).then((r) => r.product),

  deleteProduct: (id: number): Promise<string | null> =>
    DEMO ? demo((db) => { db.products = db.products.filter((x) => x.id !== id); return null; })
      : call<{ message?: string }>(`/api/admin/products?id=${id}`, { method: "DELETE" }).then((r) => r.message ?? null),

  uploadImage: async (file: File, name: string): Promise<string> => {
    const small = await shrink(file, DEMO ? 640 : 1200);
    if (DEMO) return await toDataUrl(small);
    const fd = new FormData();
    fd.append("file", small, "photo.jpg");
    fd.append("name", name);
    return (await call<{ url: string }>("/api/admin/upload", { method: "POST", body: fd })).url;
  },

  categories: (): Promise<ACategory[]> =>
    DEMO ? demo((db) => db.categories) : call<{ categories: ACategory[] }>("/api/admin/categories").then((r) => r.categories),

  saveCategory: (c: { id?: number; name: string; slug?: string }): Promise<ACategory> =>
    DEMO
      ? demo((db) => {
          const slug = slugify(c.slug || c.name);
          if (!slug) throw new Error("Category name needs letters or numbers.");
          if (db.categories.some((x) => x.slug === slug && x.id !== c.id)) throw new Error("A category with this name already exists.");
          if (c.id) {
            const cur = db.categories.find((x) => x.id === c.id)!;
            db.products.forEach((p) => { if (p.category === cur.slug) p.category = slug; });
            Object.assign(cur, { name: c.name, slug });
            return cur;
          }
          const created = { id: Math.max(0, ...db.categories.map((x) => x.id)) + 1, name: c.name, slug };
          db.categories.push(created);
          return created;
        })
      : call<{ category: ACategory }>("/api/admin/categories", { method: "POST", body: JSON.stringify(c) }).then((r) => r.category),

  deleteCategory: (id: number): Promise<void> =>
    DEMO
      ? demo((db) => {
          const cat = db.categories.find((x) => x.id === id);
          const n = cat ? db.products.filter((p) => p.category === cat.slug).length : 0;
          if (n) throw new Error(`${n} product(s) are in this category. Move them to another category first.`);
          db.categories = db.categories.filter((x) => x.id !== id);
        })
      : call("/api/admin/categories?id=" + id, { method: "DELETE" }).then(() => undefined),

  orders: (): Promise<AOrder[]> =>
    DEMO ? demo((db) => [...db.orders].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))) : call<{ orders: AOrder[] }>("/api/admin/orders").then((r) => r.orders),

  setOrderStatus: (id: number, status: string): Promise<AOrder> =>
    DEMO
      ? demo((db) => {
          if (!isOrderStatus(status)) throw new Error("Pick a valid status.");
          const o = db.orders.find((x) => x.id === id)!;
          o.status = status;
          if (status !== "pending" && !o.paidAt) o.paidAt = new Date().toISOString();
          return o;
        })
      : call<{ order: AOrder }>("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id, status }) }).then((r) => r.order),

  resendConfirmation: (id: number): Promise<string> =>
    DEMO ? demo((db) => `Demo mode: no email sent. On the live shop this re-sends the confirmation to ${db.orders.find((o) => o.id === id)?.email}.`)
      : call<{ message: string }>("/api/admin/orders", { method: "POST", body: JSON.stringify({ id, action: "resend" }) }).then((r) => r.message),

  customers: (): Promise<ACustomer[]> =>
    DEMO ? demo((db) => db.customers) : call<{ customers: ACustomer[] }>("/api/admin/customers").then((r) => r.customers),

  customerOrders: (c: ACustomer): Promise<AOrder[]> =>
    DEMO ? demo((db) => db.orders.filter((o) => o.userId === c.id || o.email.toLowerCase() === c.email.toLowerCase()))
      : call<{ orders: AOrder[] }>(`/api/admin/customers?id=${encodeURIComponent(c.id)}`).then((r) => r.orders),

  updateCustomer: (id: string, patch: { role?: Role; disabled?: boolean }): Promise<void> =>
    DEMO
      ? demo((db) => {
          if (id === "demo-admin") throw new Error("You can't change your own role or disable yourself.");
          const c = db.customers.find((x) => x.id === id)!;
          if (patch.role && isRole(patch.role)) c.role = patch.role;
          if (typeof patch.disabled === "boolean") c.disabled = patch.disabled;
        })
      : call("/api/admin/customers", { method: "PATCH", body: JSON.stringify({ id, ...patch }) }).then(() => undefined),

  deleteCustomer: (id: string): Promise<void> =>
    DEMO
      ? demo((db) => {
          if (id === "demo-admin") throw new Error("You can't delete your own account here.");
          db.customers = db.customers.filter((x) => x.id !== id);
          db.orders.forEach((o) => { if (o.userId === id) o.userId = null; });
        })
      : call(`/api/admin/customers?id=${encodeURIComponent(id)}`, { method: "DELETE" }).then(() => undefined),

  carts: (): Promise<ACart[]> =>
    DEMO ? demo((db) => [...db.carts].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))) : call<{ carts: ACart[] }>("/api/admin/carts").then((r) => r.carts),

  cartAction: (id: string, action: "recover" | "remind"): Promise<{ cart: ACart | null; message?: string }> =>
    DEMO
      ? demo((db) => {
          const c = db.carts.find((x) => x.id === id)!;
          if (action === "recover") c.recoveredAt = new Date().toISOString();
          else c.remindedAt = new Date().toISOString();
          return { cart: c, message: action === "remind" ? `Demo mode: no email sent. On the live shop the reminder goes to ${c.email}.` : undefined };
        })
      : call<{ cart: ACart | null; message?: string }>("/api/admin/carts", { method: "POST", body: JSON.stringify({ id, action }) }),

  content: (): Promise<ContentBundle> =>
    DEMO ? demo((db) => ({ site: db.site, faqs: db.faqs, private: db.private }))
      : call<ContentBundle>("/api/admin/content"),

  saveContent: (patch: { site?: Partial<EditableSite>; faqs?: AFaq[]; private?: PrivateSettings }): Promise<void> =>
    DEMO
      ? demo((db) => {
          if (patch.site) db.site = { ...db.site, ...patch.site };
          if (patch.faqs) db.faqs = patch.faqs.filter((f) => f.q.trim() && f.a.trim());
          if (patch.private) db.private = mergePrivate(patch.private);
        })
      : call("/api/admin/content", { method: "PUT", body: JSON.stringify(patch) }).then(() => undefined),

  delivery: (): Promise<DeliveryBundle> =>
    DEMO ? demo((db) => ({ settings: mergeDelivery(db.delivery ?? null), chowdeck: null }))
      : call<DeliveryBundle>("/api/admin/delivery"),

  saveDelivery: (patch: { settings?: DeliverySettings; secrets?: { apiKey?: string | null; webhookSecret?: string | null } }): Promise<void> =>
    DEMO
      ? demo((db) => {
          if (patch.secrets) throw new Error("Connect the database first: the Chowdeck key can only be saved on the live shop with Supabase set up.");
          if (patch.settings) db.delivery = mergeDelivery(patch.settings);
        })
      : call("/api/admin/delivery", { method: "PUT", body: JSON.stringify(patch) }).then(() => undefined),

  testChowdeck: (apiKey?: string): Promise<string> =>
    DEMO ? Promise.reject(new Error("Connect the database first. Testing needs the live admin panel."))
      : call<{ message: string }>("/api/admin/delivery", { method: "POST", body: JSON.stringify({ action: "test", apiKey: apiKey || undefined }) }).then((r) => r.message),

  deliveryAction: (id: number, action: DeliveryAction, extra: { reason?: string; feeId?: string } = {}): Promise<{ message?: string; order?: AOrder | null; feeId?: string; amountKobo?: number }> =>
    DEMO ? Promise.reject(new Error(DEMO_DELIVERY_MSG))
      : call<{ message?: string; order?: AOrder | null; feeId?: string; amountKobo?: number }>("/api/admin/delivery", { method: "POST", body: JSON.stringify({ id, action, ...extra }) }),
};

/** Shrinks a photo to at most `max` px on the long side, as JPEG. */
async function shrink(file: File, max: number): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Pick a photo (JPG, PNG or WebP).");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error("That photo could not be read.")); i.src = url; });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, bad) => canvas.toBlob((b) => (b ? ok(b) : bad(new Error("Could not prepare the photo."))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}
const toDataUrl = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(b); });
