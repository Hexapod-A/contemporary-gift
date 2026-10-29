// Email through Resend's HTTP API (no SDK needed). Skips quietly when keys are missing.

export type EmailResult = { ok: boolean; skipped?: boolean; error?: string };

export async function sendEmail(to: string | null | undefined, subject: string, html: string, text?: string): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) { console.info("[email] skipped (RESEND_API_KEY / MAIL_FROM not set)"); return { ok: false, skipped: true }; }
  if (!to) { console.info("[email] skipped (no recipient)"); return { ok: false, skipped: true }; }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html, ...(text ? { text } : {}), ...(process.env.MAIL_REPLY_TO ? { reply_to: process.env.MAIL_REPLY_TO } : {}) }),
    });
    if (!res.ok) {
      const error = `resend ${res.status}: ${(await res.text()).slice(0, 200)}`;
      console.error("[email] failed:", error);
      return { ok: false, error };
    }
    return { ok: true };
  } catch (e) {
    console.error("[email] failed:", e);
    return { ok: false, error: String(e) };
  }
}
