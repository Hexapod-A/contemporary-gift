"use client";
import { useEffect, useState } from "react";
import { adminApi, DEMO } from "@/lib/admin/client";
import { koboToInput, parseNairaToKobo, koboToNaira } from "@/lib/admin/money";
import type { PrivateSettings } from "@/lib/site-merge";
import { AdminOnly, useAdmin } from "@/components/admin/AdminShell";
import ChowdeckSettings from "@/components/admin/ChowdeckSettings";
import { Button, Card, ErrorNote, Field, Input, Loading, PageHeader } from "@/components/admin/ui";

export default function SettingsPage() {
  return <AdminOnly area="settings"><Settings /></AdminOnly>;
}

function Settings() {
  const { toast } = useAdmin();
  const [fee, setFee] = useState("");
  const [freeFrom, setFreeFrom] = useState("");
  const [priv, setPriv] = useState<PrivateSettings | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.content().then((c) => {
      setFee(koboToInput(Math.round(c.site.deliveryFee * 100)));
      setFreeFrom(koboToInput(Math.round(c.site.freeDeliveryFrom * 100)));
      setPriv(c.private ?? { lowStockDefault: 5, alertEmail: "", alertPhone: "" });
    }).catch((e) => setErr(e.message));
  }, []);

  const save = async () => {
    setErr(null);
    const feeK = parseNairaToKobo(fee), freeK = parseNairaToKobo(freeFrom);
    if (feeK == null) return setErr("Enter a valid delivery fee (0 for free delivery).");
    if (freeK == null) return setErr("Enter a valid free-delivery amount.");
    if (!priv || !Number.isInteger(Number(priv.lowStockDefault)) || Number(priv.lowStockDefault) < 0) return setErr("Low-stock level must be a whole number.");
    if (priv.alertEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(priv.alertEmail)) return setErr("The alert email doesn't look right.");
    setBusy(true);
    try {
      await adminApi.saveContent({ site: { deliveryFee: koboToNaira(feeK), freeDeliveryFrom: koboToNaira(freeK) }, private: { ...priv, lowStockDefault: Number(priv.lowStockDefault) } });
      toast("Settings saved");
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  if (!priv && !err) return <><PageHeader title="Settings" /><Loading /></>;
  return (
    <>
      <PageHeader title="Settings" sub="Delivery (Chowdeck riders, flat fee), and where stock and order alerts go." />
      {err && <div className="mb-4"><ErrorNote>{err}</ErrorNote></div>}
      {priv && (
        <div className="space-y-5">
          <Card className="space-y-3 p-4 sm:p-5">
            <h2 className="text-[17px] font-bold text-forest">Delivery</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Flat delivery fee (₦)" hint="Used when Chowdeck is off or can't price an order (shown as an estimate)"><Input value={fee} onChange={(e) => setFee(e.target.value)} inputMode="decimal" /></Field>
              <Field label="Free delivery from (₦)" hint="Orders at or above this. With Chowdeck, you pay the rider fee."><Input value={freeFrom} onChange={(e) => setFreeFrom(e.target.value)} inputMode="decimal" /></Field>
            </div>
          </Card>
          <Card className="space-y-3 p-4 sm:p-5">
            <h2 className="text-[17px] font-bold text-forest">Stock & alerts</h2>
            <Field label="Default low-stock level" hint="New products start with this. Each product can have its own in Products.">
              <Input value={String(priv.lowStockDefault)} onChange={(e) => setPriv({ ...priv, lowStockDefault: e.target.value as unknown as number })} inputMode="numeric" className="max-w-[140px]" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Alert email" hint="New orders and low-stock emails"><Input value={priv.alertEmail} onChange={(e) => setPriv({ ...priv, alertEmail: e.target.value })} inputMode="email" placeholder="you@example.com" /></Field>
              <Field label="Alert phone (SMS)" hint="Low-stock texts"><Input value={priv.alertPhone} onChange={(e) => setPriv({ ...priv, alertPhone: e.target.value })} inputMode="tel" placeholder="0801 234 5678" /></Field>
            </div>
            <p className="text-xs text-muted">Emails and texts need the email/SMS keys set in Vercel (see the README).</p>
          </Card>
          <div className="flex justify-end"><Button onClick={save} disabled={busy} className="min-w-[140px]">{busy ? "Saving…" : "Save settings"}</Button></div>
          <ChowdeckSettings />
          {DEMO && <p className="rounded-lg bg-[#f8fae0] px-3 py-2 text-[13px] text-ink">Demo mode: these settings stay in this browser and don&apos;t change the live shop.</p>}
        </div>
      )}
    </>
  );
}
