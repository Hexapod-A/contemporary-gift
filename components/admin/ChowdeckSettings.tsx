"use client";
import { useCallback, useEffect, useState } from "react";
import { adminApi, DEMO, type ChowdeckStatus } from "@/lib/admin/client";
import { formatKobo } from "@/lib/admin/money";
import { DEFAULT_DELIVERY, type DeliverySettings } from "@/lib/delivery-settings";
import { useAdmin } from "./AdminShell";
import { Badge, Button, Card, ErrorNote, Field, fmtDate, Input, Loading, Toggle } from "./ui";

const BLOCKER: Record<string, string> = {
  no_key: "Not connected: add your Chowdeck API key below. Until then checkout uses the flat delivery fee.",
  disabled: "Chowdeck is switched off below, so checkout uses the flat delivery fee.",
  no_pickup: "Add the store pickup address below so Chowdeck can price deliveries.",
};

function Copy({ text }: { text: string }) {
  const { toast } = useAdmin();
  return (
    <Button size="sm" variant="secondary" onClick={() => navigator.clipboard?.writeText(text).then(() => toast("Copied"), () => toast("Couldn't copy"))}>Copy</Button>
  );
}

/** Admin > Settings: Chowdeck key, pickup point, on/off switches, Relay wallet. */
export default function ChowdeckSettings() {
  const { toast } = useAdmin();
  const [s, setS] = useState<DeliverySettings | null>(null);
  const [cd, setCd] = useState<ChowdeckStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [secret, setSecret] = useState("");
  const [test, setTest] = useState<{ ok: boolean; msg: string } | null>(null);

  const load = useCallback(() => adminApi.delivery().then((b) => { setS(b.settings); setCd(b.chowdeck); }).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const set = <K extends keyof DeliverySettings>(k: K, v: DeliverySettings[K]) => setS((x) => (x ? { ...x, [k]: v } : x));

  const saveSettings = async () => {
    if (!s) return;
    setErr(null);
    if (s.pickupPhone && s.pickupPhone.replace(/\D/g, "").length < 10) return setErr("The pickup phone number looks too short.");
    setBusy("save");
    try { await adminApi.saveDelivery({ settings: s }); toast("Delivery settings saved"); await load(); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(null); }
  };
  const saveKeys = async (remove = false) => {
    setErr(null); setTest(null);
    const secrets: { apiKey?: string | null; webhookSecret?: string | null } = {};
    if (remove) { secrets.apiKey = null; secrets.webhookSecret = null; }
    else {
      if (apiKey.trim()) secrets.apiKey = apiKey.trim();
      if (secret.trim()) secrets.webhookSecret = secret.trim();
      if (!Object.keys(secrets).length) return setErr("Paste the API key (and webhook secret, if you have one) first.");
    }
    setBusy(remove ? "remove" : "keys");
    try {
      await adminApi.saveDelivery({ secrets });
      setApiKey(""); setSecret("");
      toast(remove ? "Saved key removed" : "Chowdeck key saved");
      await load();
      if (!remove) runTest("");
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(null); }
  };
  const runTest = async (key: string) => {
    setBusy("test"); setTest(null);
    try { setTest({ ok: true, msg: await adminApi.testChowdeck(key || undefined) }); }
    catch (e) { setTest({ ok: false, msg: (e as Error).message }); }
    finally { setBusy(null); }
  };
  const pinHere = () => {
    if (!("geolocation" in navigator)) return setErr("This browser can't share location.");
    navigator.geolocation.getCurrentPosition(
      (p) => { set("pickupLat", Number(p.coords.latitude.toFixed(6))); set("pickupLng", Number(p.coords.longitude.toFixed(6))); toast("Pin set from this device. Save to keep it."); },
      () => setErr("Location not shared."),
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  };

  if (!s && !err) return <Card className="p-4"><Loading /></Card>;
  const w = cd?.wallet;
  const acct = cd?.account;

  return (
    <div className="space-y-5">
      <Card className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-bold text-forest">Chowdeck delivery</h2>
          {cd ? <Badge tone={cd.keySet ? "green" : "amber"}>{cd.keySet ? "Connected" : "Not connected"}</Badge> : <Badge tone="amber">Demo</Badge>}
        </div>
        <p className="text-[13px] text-muted">Chowdeck prices each delivery live at checkout and sends a rider as soon as an order is paid. Fees come out of your Chowdeck Relay wallet.</p>
        {err && <ErrorNote>{err}</ErrorNote>}

        {DEMO ? (
          <p className="rounded-lg bg-[#f8fae0] px-3 py-2 text-[13px] leading-relaxed text-ink">
            <strong>Connect the database first.</strong> The Chowdeck key can only be saved here once the shop&apos;s Supabase database is connected (Supabase keys in Vercel, see README). Until then you can add <code>CHOWDECK_API_KEY</code> in Vercel → Project → Settings → Environment Variables and redeploy; it works the same way.
          </p>
        ) : cd && (
          <>
            {cd.blocker && <p className="rounded-lg bg-[#fff4e5] px-3 py-2 text-[13px] text-ink">{BLOCKER[cd.blocker] ?? cd.blocker}</p>}
            {cd.keySet && (
              <p className="text-[13px] text-ink">Key in use: <span className="font-mono">{cd.keyHint}</span> ({cd.keySource === "admin" ? "saved here" : "from Vercel env"})
                {cd.webhookSecretSet ? " · webhook secret set" : " · no webhook secret"}</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Chowdeck API key" hint="Chowdeck dashboard → Settings → Developer. Stored on the server only; never shown again.">
                <Input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={cd.keyHint ? `Saved ${cd.keyHint} · paste to replace` : "Paste your API key"} />
              </Field>
              <Field label="Webhook secret (optional)" hint="Same Developer page, if Chowdeck shows one. Used to check webhook signatures.">
                <Input type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={cd.webhookSecretSet ? "Saved · paste to replace" : "Paste your webhook secret"} />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => saveKeys(false)} disabled={!!busy}>{busy === "keys" ? "Saving…" : "Save key"}</Button>
              <Button size="sm" variant="secondary" onClick={() => runTest(apiKey)} disabled={!!busy || (!apiKey && !cd.keySet)}>{busy === "test" ? "Testing…" : "Test connection"}</Button>
              {cd.keySource === "admin" && <Button size="sm" variant="danger" onClick={() => saveKeys(true)} disabled={!!busy}>{busy === "remove" ? "Removing…" : "Remove saved key"}</Button>}
            </div>
            {test && <p className={`rounded-lg px-3 py-2 text-[13px] ${test.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{test.ok ? "✓ " : "✗ "}{test.msg}</p>}
            <Field label="Webhook URL" hint="Paste this in Chowdeck dashboard → Settings → Developer → Webhook URL, so delivery updates arrive here.">
              <div className="flex gap-2"><Input readOnly value={cd.webhookUrl} className="font-mono text-xs" /><Copy text={cd.webhookUrl} /></div>
            </Field>
          </>
        )}
      </Card>

      {s && (
        <Card className="space-y-3 p-4 sm:p-5">
          <h2 className="text-[17px] font-bold text-forest">Pickup &amp; booking</h2>
          <Toggle checked={s.chowdeckEnabled} onChange={(v) => set("chowdeckEnabled", v)} label="Use Chowdeck for delivery" hint="Off = everyone pays the flat delivery fee and you arrange delivery yourself." />
          <Toggle checked={s.autoBook} onChange={(v) => set("autoBook", v)} label="Book the rider automatically when paid" hint="Off = book each rider from the order screen when the package is ready." />
          <Field label="Store pickup address" hint="Where riders collect orders. Full street address, area and city.">
            <Input value={s.pickupAddress} onChange={(e) => set("pickupAddress", e.target.value)} placeholder="12 Example Street, Gbagada, Lagos" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude" hint="Optional, more exact"><Input value={s.pickupLat ?? ""} inputMode="decimal" onChange={(e) => set("pickupLat", e.target.value === "" ? null : (e.target.value as unknown as number))} placeholder="6.5536" /></Field>
            <Field label="Longitude"><Input value={s.pickupLng ?? ""} inputMode="decimal" onChange={(e) => set("pickupLng", e.target.value === "" ? null : (e.target.value as unknown as number))} placeholder="3.3915" /></Field>
          </div>
          <Button size="sm" variant="ghost" onClick={pinHere}>📍 I&apos;m at the store: use this device&apos;s location</Button>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Pickup contact name"><Input value={s.pickupName} onChange={(e) => set("pickupName", e.target.value)} placeholder="Contemporary Gift" /></Field>
            <Field label="Pickup phone" hint="The rider calls this"><Input value={s.pickupPhone} onChange={(e) => set("pickupPhone", e.target.value)} inputMode="tel" placeholder="0801 234 5678" /></Field>
            <Field label="Pickup email"><Input value={s.pickupEmail} onChange={(e) => set("pickupEmail", e.target.value)} inputMode="email" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Parcel type" hint="Told to Chowdeck"><Input value={s.itemType} onChange={(e) => set("itemType", e.target.value)} placeholder={DEFAULT_DELIVERY.itemType} /></Field>
            <Field label="Quote valid (minutes)" hint="Checkout re-prices after this"><Input value={String(s.quoteMinutes)} inputMode="numeric" onChange={(e) => set("quoteMinutes", e.target.value as unknown as number)} /></Field>
          </div>

          <h3 className="pt-2 text-[15px] font-bold text-forest">Relay wallet</h3>
          {!cd || !cd.keySet ? (
            <p className="text-[13px] text-muted">Shows your balance and top-up account once Chowdeck is connected.</p>
          ) : w && "error" in w ? (
            <ErrorNote>Couldn&apos;t read the wallet: {w.error}</ErrorNote>
          ) : w ? (
            <div className={`rounded-lg p-3 ${w.low ? "bg-red-50" : "bg-cream"}`}>
              <p className="text-[13px] text-muted">Balance</p>
              <p className={`text-2xl font-extrabold ${w.low ? "text-red-700" : "text-forest"}`}>{formatKobo(w.balanceKobo)}</p>
              {w.low && <p className="mt-1 text-[13px] font-semibold text-red-700">Below your {formatKobo(s.lowBalanceAlert * 100)} alert level. Top up so riders can be booked.</p>}
            </div>
          ) : null}
          {acct?.account_number && (
            <div className="rounded-lg border border-line p-3 text-[13px]">
              <p className="text-muted">Top up by bank transfer to:</p>
              <p className="mt-1 font-semibold text-ink">{acct.bank_name}</p>
              <div className="flex items-center justify-between gap-2"><p className="font-mono text-lg font-bold tracking-wider text-ink">{acct.account_number}</p><Copy text={String(acct.account_number)} /></div>
              <p className="text-muted">{acct.account_name}</p>
            </div>
          )}
          <div className="grid grid-cols-2 items-end gap-3">
            <Field label="Low-balance alert (₦)"><Input value={String(s.lowBalanceAlert)} inputMode="numeric" onChange={(e) => set("lowBalanceAlert", e.target.value as unknown as number)} /></Field>
            <Toggle checked={s.lowBalanceEmail} onChange={(v) => set("lowBalanceEmail", v)} label="Email me" />
          </div>
          {cd?.history && cd.history.length > 0 && (
            <details className="text-[13px]">
              <summary className="cursor-pointer font-semibold text-forest">Wallet history (last 30 days)</summary>
              <ul className="mt-2 divide-y divide-line">
                {cd.history.map((h, i) => (
                  <li key={i} className="flex justify-between gap-3 py-1.5">
                    <span className="min-w-0"><span className="block truncate text-ink">{h.reason || h.category}</span><span className="text-xs text-muted">{fmtDate(h.at)}</span></span>
                    <span className={`shrink-0 font-semibold ${h.amountKobo < 0 ? "text-red-700" : "text-emerald-700"}`}>{h.amountKobo < 0 ? "−" : "+"}{formatKobo(Math.abs(h.amountKobo))}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="flex justify-end pt-1"><Button onClick={saveSettings} disabled={!!busy} className="min-w-[140px]">{busy === "save" ? "Saving…" : "Save delivery settings"}</Button></div>
        </Card>
      )}
    </div>
  );
}
