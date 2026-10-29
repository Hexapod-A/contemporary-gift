// What happens automatically after an order is paid: stock goes down, the customer gets an
// email + SMS, the owner gets an email, and low-stock alerts go out. Every step is optional:
// missing keys skip it with a log line, and nothing here can fail the checkout.
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyOrder, DEFAULT_LOW_STOCK_THRESHOLD, type StockChange } from "../stock";
import { sendEmail } from "./email";
import { sendSms } from "./sms";
import { lowStockEmail, lowStockSms, newOrderAlertEmail, orderConfirmationEmail, orderSms, type LowStockItem, type OrderInfo } from "./templates";

export { sendEmail } from "./email";
export { sendSms } from "./sms";

/** Takes the paid quantities off stock in Supabase and returns what changed. */
export async function decrementStock(db: SupabaseClient, lines: { id: number; qty: number }[]): Promise<StockChange[]> {
  const changes: StockChange[] = [];
  // Preferred: the decrement_stock() SQL function (atomic, see supabase/migrations).
  let rpcWorks = true;
  for (const l of lines) {
    if (!rpcWorks) break;
    const { data, error } = await db.rpc("decrement_stock", { p_product_id: l.id, p_qty: l.qty });
    if (error) { rpcWorks = false; if (changes.length) break; console.warn("[stock] decrement_stock() not found, using a plain update:", error.message); break; }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) continue;
    const [change] = applyOrder([{ id: l.id, name: row.name, stock: row.stock_before, threshold: row.low_stock_threshold }], [{ id: l.id, qty: l.qty }]);
    if (change) changes.push(change);
  }
  if (rpcWorks) return changes;
  // Fallback when the migration hasn't been run yet: read, compute, write.
  const done = new Set(changes.map((c) => c.id));
  const todo = lines.filter((l) => !done.has(l.id));
  if (!todo.length) return changes;
  const { data: rows, error } = await db.from("products").select("id,name,stock,low_stock_threshold").in("id", todo.map((l) => l.id));
  if (error || !rows) {
    // Older schema without low_stock_threshold.
    const { data: rows2 } = await db.from("products").select("id,name,stock").in("id", todo.map((l) => l.id));
    if (!rows2) return changes;
    return changes.concat(await write(db, applyOrder(rows2.map((r) => ({ id: r.id, name: r.name, stock: r.stock ?? 0, threshold: DEFAULT_LOW_STOCK_THRESHOLD })), todo)));
  }
  return changes.concat(await write(db, applyOrder(rows.map((r) => ({ id: r.id, name: r.name, stock: r.stock ?? 0, threshold: r.low_stock_threshold })), todo)));
}

async function write(db: SupabaseClient, changes: StockChange[]) {
  for (const c of changes) await db.from("products").update({ stock: c.after }).eq("id", c.id);
  return changes;
}

/** Emails (and optionally texts) the owner about products that just went low or out. */
export type AlertTargets = { email?: string | null; phone?: string | null };

export async function sendLowStockAlerts(changes: StockChange[], to: AlertTargets = {}) {
  const items: LowStockItem[] = changes.filter((c) => c.alert).map((c) => ({ name: c.name, after: c.after, threshold: c.threshold, alert: c.alert! }));
  if (!items.length) return { sent: 0 };
  const mail = lowStockEmail(items);
  await Promise.allSettled([
    sendEmail(to.email || process.env.STORE_ALERT_EMAIL, mail.subject, mail.html),
    (to.phone || process.env.STORE_ALERT_PHONE) ? sendSms((to.phone || process.env.STORE_ALERT_PHONE)!, lowStockSms(items)) : Promise.resolve(null),
  ]);
  return { sent: items.length };
}

/** Customer email + SMS and the owner's new-order email. */
export async function sendOrderNotifications(o: OrderInfo, to: AlertTargets = {}, opts: { ownerAlert?: boolean } = {}) {
  const c = orderConfirmationEmail(o);
  const owner = newOrderAlertEmail(o);
  await Promise.allSettled([
    sendEmail(o.email, c.subject, c.html, c.text),
    sendSms(o.phone, orderSms(o)),
    opts.ownerAlert === false ? Promise.resolve(null) : sendEmail(to.email || process.env.STORE_ALERT_EMAIL, owner.subject, owner.html),
  ]);
}
