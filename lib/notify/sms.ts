// SMS sending behind one small interface, so the provider can be swapped.
// Default provider: Termii (Nigeria). To add another, write a provider with the same
// `send` shape and pick it with SMS_PROVIDER in the environment.

export type SmsResult = { ok: boolean; skipped?: boolean; error?: string };
export interface SmsProvider {
  name: string;
  configured(): boolean;
  send(to: string, text: string): Promise<SmsResult>;
}

/** Nigerian numbers in the international format SMS providers expect: 0801 234 5678 -> 2348012345678. */
export function normalizeNgPhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let d = String(input).replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("234")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  if (!/^[789]\d{9}$/.test(d)) return null;
  return `234${d}`;
}

export const termii: SmsProvider = {
  name: "termii",
  configured: () => Boolean(process.env.TERMII_API_KEY && process.env.TERMII_SENDER_ID),
  async send(to, text) {
    const res = await fetch(`${process.env.TERMII_BASE_URL || "https://api.ng.termii.com"}/api/sms/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: process.env.TERMII_API_KEY,
        to,
        from: process.env.TERMII_SENDER_ID,
        sms: text,
        type: "plain",
        channel: process.env.TERMII_CHANNEL || "generic",
      }),
    });
    if (!res.ok) return { ok: false, error: `termii ${res.status}: ${(await res.text()).slice(0, 200)}` };
    return { ok: true };
  },
};

const providers: Record<string, SmsProvider> = { termii };

export function smsProvider(): SmsProvider {
  return providers[(process.env.SMS_PROVIDER || "termii").toLowerCase()] ?? termii;
}

/** Sends an SMS if a provider is configured; otherwise logs and does nothing. Never throws. */
export async function sendSms(rawTo: string | null | undefined, text: string): Promise<SmsResult> {
  const p = smsProvider();
  const to = normalizeNgPhone(rawTo);
  if (!p.configured()) { console.info(`[sms] skipped (${p.name} keys not set)`); return { ok: false, skipped: true }; }
  if (!to) { console.info("[sms] skipped (no valid Nigerian phone number)"); return { ok: false, skipped: true }; }
  try {
    const r = await p.send(to, text);
    if (!r.ok) console.error("[sms] failed:", r.error);
    return r;
  } catch (e) {
    console.error("[sms] failed:", e);
    return { ok: false, error: String(e) };
  }
}
