// Email and SMS wording for the shop's automatic messages, in the site's colours.
import { naira } from "../format";
import { site } from "../site";

export const C = { pink: "#e0457b", forest: "#1d4a2c", indigo: "#2a2563", cream: "#f8f0e5", ink: "#1b1b1b", muted: "#6b6b6b", line: "#ececec", price: "#3f8a35" };

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");

const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

export type OrderLine = { name: string; qty: number; unitPrice: number };
export type OrderInfo = { orderNumber: string; reference: string; customerName: string; email: string; phone: string; address: string; lines: OrderLine[]; subtotal: number; delivery: number; total: number };

function layout(title: string, body: string) {
  const base = siteUrl();
  const logo = base ? `<img src="${base}/images/logo.png" alt="${esc(site.name)}" height="64" style="height:64px;width:auto;border:0;display:block;margin:0 auto">` : `<div style="font:700 22px Georgia,serif;color:${C.forest}">${esc(site.name)}</div>`;
  const contact = [site.phone, site.email].filter(Boolean).map(esc).join(" &middot; ");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${C.cream};font-family:Helvetica,Arial,sans-serif;color:${C.ink}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream};padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden">
<tr><td style="padding:24px 24px 16px;text-align:center;border-bottom:4px solid ${C.pink}">${logo}</td></tr>
<tr><td style="padding:28px 24px 8px">${body}</td></tr>
<tr><td style="background:${C.indigo};color:#ffffff;padding:18px 24px;text-align:center;font-size:12px;line-height:18px">
${esc(site.copyright || site.name)}${contact ? `<br>${contact}` : ""}${base ? `<br><a href="${base}" style="color:#ffffff">${esc(base.replace(/^https?:\/\//, ""))}</a>` : ""}
</td></tr></table></td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<p style="text-align:center;margin:28px 0"><a href="${href}" style="background:${C.pink};color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:999px;display:inline-block">${esc(label)}</a></p>`;

function itemsTable(lines: OrderLine[], rows: [string, number][]) {
  const items = lines.map((l) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${C.line}">${esc(l.name)} <span style="color:${C.muted}">&times; ${l.qty}</span></td><td style="padding:10px 0;border-bottom:1px solid ${C.line};text-align:right;white-space:nowrap">${naira(l.unitPrice * l.qty)}</td></tr>`).join("");
  const totals = rows.map(([k, v], i) => `<tr><td style="padding:6px 0;${i === rows.length - 1 ? `font-weight:bold;color:${C.forest};font-size:16px` : `color:${C.muted}`}">${esc(k)}</td><td style="padding:6px 0;text-align:right;${i === rows.length - 1 ? `font-weight:bold;color:${C.forest};font-size:16px` : ""}">${naira(v)}</td></tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:16px 0">${items}${totals}</table>`;
}

export function orderConfirmationEmail(o: OrderInfo) {
  const first = o.customerName.split(" ")[0] || "there";
  const body = `<h1 style="margin:0 0 8px;font:700 24px Georgia,serif;color:${C.forest}">Thank you for your order!</h1>
<p style="margin:0 0 16px;line-height:22px">Hi ${esc(first)}, we've received your payment and your order is being prepared.</p>
<p style="margin:0;font-size:14px"><strong>Order number:</strong> ${esc(o.orderNumber)}<br><span style="color:${C.muted}">Payment reference: ${esc(o.reference)}</span></p>
${itemsTable(o.lines, [["Subtotal", o.subtotal], ["Delivery", o.delivery], ["Total paid", o.total]])}
<p style="margin:0 0 4px;font-size:14px"><strong>Delivery details</strong></p>
<p style="margin:0;font-size:14px;line-height:21px;color:${C.muted}">${esc(o.customerName)}<br>${esc(o.phone)}<br>${esc(o.address)}</p>
<p style="margin:20px 0 0;font-size:14px;line-height:21px">We'll contact you about delivery. Questions? Just reply to this email${site.phone ? ` or call ${esc(site.phone)}` : ""}.</p>`;
  const text = `Thank you for your order!\nOrder number: ${o.orderNumber}\n${o.lines.map((l) => `${l.name} x ${l.qty}: ${naira(l.unitPrice * l.qty)}`).join("\n")}\nDelivery: ${naira(o.delivery)}\nTotal paid: ${naira(o.total)}\n\n${site.name}`;
  return { subject: `Order ${o.orderNumber} confirmed - ${site.name}`, html: layout("Order confirmed", body), text };
}

export function newOrderAlertEmail(o: OrderInfo) {
  const body = `<h1 style="margin:0 0 8px;font:700 22px Georgia,serif;color:${C.forest}">New paid order: ${esc(o.orderNumber)}</h1>
<p style="margin:0;font-size:14px;line-height:21px">${esc(o.customerName)} &middot; ${esc(o.email)} &middot; ${esc(o.phone)}<br>${esc(o.address)}<br><span style="color:${C.muted}">Paystack reference: ${esc(o.reference)}</span></p>
${itemsTable(o.lines, [["Subtotal", o.subtotal], ["Delivery", o.delivery], ["Total paid", o.total]])}`;
  return { subject: `New order ${o.orderNumber} - ${naira(o.total)}`, html: layout("New order", body) };
}

export function orderSms(o: OrderInfo) {
  return `${site.name}: thank you! Order ${o.orderNumber} is confirmed. Total paid ${naira(o.total)}. We'll contact you about delivery.`;
}

export type LowStockItem = { name: string; after: number; threshold: number; alert: "low" | "out" };

export function lowStockEmail(items: LowStockItem[]) {
  const rows = items.map((i) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${C.line}">${esc(i.name)}</td><td style="padding:10px 0;border-bottom:1px solid ${C.line};text-align:right;font-weight:bold;color:${i.alert === "out" ? C.pink : C.forest}">${i.alert === "out" ? "Out of stock" : `${i.after} left`}</td></tr>`).join("");
  const body = `<h1 style="margin:0 0 8px;font:700 22px Georgia,serif;color:${C.forest}">Stock running low</h1>
<p style="margin:0;font-size:14px;line-height:21px">These products just dropped to their low-stock level after an order. Time to restock:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:16px 0">${rows}</table>
<p style="margin:0;font-size:12px;color:${C.muted}">Update the stock in Supabase &gt; Table editor &gt; products (stock column).</p>`;
  const out = items.filter((i) => i.alert === "out").length;
  return { subject: `${out ? "Out of stock" : "Low stock"}: ${items.map((i) => i.name).join(", ").slice(0, 120)}`, html: layout("Low stock", body) };
}

export const lowStockSms = (items: LowStockItem[]) =>
  `${site.name} stock alert: ${items.map((i) => `${i.name} ${i.alert === "out" ? "OUT" : `${i.after} left`}`).join("; ")}`.slice(0, 300);

export function abandonedCartEmail(name: string | null, lines: OrderLine[], link: string) {
  const subtotal = lines.reduce((n, l) => n + l.unitPrice * l.qty, 0);
  const body = `<h1 style="margin:0 0 8px;font:700 24px Georgia,serif;color:${C.forest}">You left something in your cart</h1>
<p style="margin:0;line-height:22px">Hi${name ? ` ${esc(name.split(" ")[0])}` : ""}, your items are still waiting for you. Imported favourites can sell out quickly, so complete your order while they're in stock.</p>
${itemsTable(lines, [["Subtotal", subtotal]])}
${button(link, "Return to my cart")}
<p style="margin:0;font-size:12px;color:${C.muted};text-align:center">If you've already ordered, please ignore this email.</p>`;
  return { subject: `Your cart at ${site.name} is waiting`, html: layout("Your cart", body) };
}

/** Short, readable order number from the database id (CG-000123), or from the Paystack reference. */
export const orderNumber = (id: number | string | null | undefined, reference: string) =>
  id != null && id !== "" ? `CG-${String(id).padStart(6, "0")}` : reference.toUpperCase().slice(-10);
