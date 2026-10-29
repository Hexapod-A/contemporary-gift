"use client";
import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin/client";
import { telLink, whatsappLink, type EditableSite } from "@/lib/site-merge";
import type { AFaq } from "@/lib/admin/types";
import { useAdmin } from "@/components/admin/AdminShell";
import { Button, Card, ErrorNote, Field, Input, Loading, PageHeader, TextArea } from "@/components/admin/ui";

const mapQuery = (embed: string) => { try { return new URL(embed).searchParams.get("q") ?? ""; } catch { return ""; } };
const mapEmbedFor = (q: string) => `https://www.google.com/maps?q=${encodeURIComponent(q.trim() || "Lagos, Nigeria")}&output=embed`;

function Section({ title, sub, children, onSave, busy }: { title: string; sub?: string; children: React.ReactNode; onSave: () => void; busy: boolean }) {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-[17px] font-bold text-forest">{title}</h2>
      {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
      <div className="mt-4 space-y-3">{children}</div>
      <div className="mt-4 flex justify-end"><Button onClick={onSave} disabled={busy}>{busy ? "Saving…" : "Save"}</Button></div>
    </Card>
  );
}

export default function ContentPage() {
  const { toast } = useAdmin();
  const [s, setS] = useState<EditableSite | null>(null);
  const [faqs, setFaqs] = useState<AFaq[]>([]);
  const [mapQ, setMapQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    adminApi.content().then((c) => { setS(c.site); setFaqs(c.faqs); setMapQ(mapQuery(c.site.mapEmbed)); }).catch((e) => setErr(e.message));
  }, []);
  const set = <K extends keyof EditableSite>(k: K, v: EditableSite[K]) => setS((x) => (x ? { ...x, [k]: v } : x));

  const save = async (key: string, patch: Parameters<typeof adminApi.saveContent>[0], ok: string) => {
    setBusy(key); setErr(null);
    try { await adminApi.saveContent(patch); toast(ok); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(null); }
  };

  if (err && !s) return <><PageHeader title="Content & FAQs" /><ErrorNote>{err}</ErrorNote></>;
  if (!s) return <><PageHeader title="Content & FAQs" /><Loading /></>;

  return (
    <>
      <PageHeader title="Content & FAQs" sub="Words on the shop. Saved changes show on the site within a minute." />
      {err && <div className="mb-4"><ErrorNote>{err}</ErrorNote></div>}
      <div className="space-y-5">
        <Section title="Store contact & hours" sub="Shown in the header, footer, contact page and chat bubble. Empty fields stay hidden on the site." busy={busy === "contact"}
          onSave={() => save("contact", { site: { phone: s.phone, phoneHref: telLink(s.phone), whatsappLabel: s.whatsappLabel, whatsapp: whatsappLink(s.whatsappLabel), email: s.email, address: s.address, hours: s.hours, mapEmbed: mapEmbedFor(mapQ || s.address), socials: s.socials } }, "Contact details saved")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Phone number" hint="e.g. 0801 234 5678"><Input value={s.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" /></Field>
            <Field label="WhatsApp number" hint="Turns on the WhatsApp button"><Input value={s.whatsappLabel} onChange={(e) => set("whatsappLabel", e.target.value)} inputMode="tel" /></Field>
            <Field label="Email"><Input value={s.email} onChange={(e) => set("email", e.target.value)} inputMode="email" /></Field>
            <Field label="Store address" hint={'Shown as "<address>, Nigeria"'}><Input value={s.address} onChange={(e) => set("address", e.target.value)} placeholder="12 Example Street, Gbagada, Lagos" /></Field>
          </div>
          <Field label="Opening hours" hint="One line per row, e.g. MONDAY – FRIDAY: 8:00 AM – 6:00 PM">
            <TextArea value={s.hours.join("\n")} onChange={(e) => set("hours", e.target.value.split("\n"))} rows={3} />
          </Field>
          <Field label="Map location" hint="Place or address for the map on the contact page"><Input value={mapQ} onChange={(e) => setMapQ(e.target.value)} placeholder="Gbagada, Lagos" /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(s.socials) as (keyof EditableSite["socials"])[]).map((k) => (
              <Field key={k} label={k[0].toUpperCase() + k.slice(1) + " link"}><Input value={s.socials[k]} onChange={(e) => set("socials", { ...s.socials, [k]: e.target.value })} inputMode="url" /></Field>
            ))}
          </div>
        </Section>

        <Section title="Homepage banners & sale texts" busy={busy === "home"}
          onSave={() => save("home", { site: { heroScript: s.heroScript, heroTitle: s.heroTitle, sale1Script: s.sale1Script, sale1Title: s.sale1Title, sale2Script: s.sale2Script, sale2Title: s.sale2Title } }, "Homepage texts saved")}>
          <Field label="Hero small line (pink script)"><Input value={s.heroScript} onChange={(e) => set("heroScript", e.target.value)} /></Field>
          <Field label="Hero title"><TextArea value={s.heroTitle} onChange={(e) => set("heroTitle", e.target.value)} rows={2} className="min-h-[64px]" /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Banner 1 small line"><Input value={s.sale1Script} onChange={(e) => set("sale1Script", e.target.value)} /></Field>
            <Field label="Banner 1 title"><Input value={s.sale1Title} onChange={(e) => set("sale1Title", e.target.value)} /></Field>
            <Field label="Banner 2 small line"><Input value={s.sale2Script} onChange={(e) => set("sale2Script", e.target.value)} /></Field>
            <Field label="Banner 2 title"><Input value={s.sale2Title} onChange={(e) => set("sale2Title", e.target.value)} /></Field>
          </div>
        </Section>

        <Section title="FAQs" sub="The /faq page and the chat bubble answer from this list." busy={busy === "faq"} onSave={() => save("faq", { faqs }, "FAQs saved")}>
          {faqs.map((f, i) => (
            <div key={i} className="rounded-lg border border-line bg-[#fafaf8] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-muted">Question {i + 1}</span>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => setFaqs((l) => { const n = [...l]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}>↑</Button>
                  <Button size="sm" variant="ghost" aria-label="Move down" disabled={i === faqs.length - 1} onClick={() => setFaqs((l) => { const n = [...l]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })}>↓</Button>
                  <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setFaqs((l) => l.filter((_, k) => k !== i))}>Remove</Button>
                </div>
              </div>
              <Input value={f.q} onChange={(e) => setFaqs((l) => l.map((x, k) => (k === i ? { ...x, q: e.target.value } : x)))} placeholder="Question" aria-label={`Question ${i + 1}`} />
              <TextArea value={f.a} onChange={(e) => setFaqs((l) => l.map((x, k) => (k === i ? { ...x, a: e.target.value } : x)))} placeholder="Answer" aria-label={`Answer ${i + 1}`} className="mt-2" rows={3} />
            </div>
          ))}
          <Button variant="secondary" onClick={() => setFaqs((l) => [...l, { q: "", a: "" }])} className="w-full">+ Add question</Button>
        </Section>
      </div>
    </>
  );
}
