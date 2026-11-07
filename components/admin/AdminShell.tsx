"use client";
// The admin panel frame: sign-in gate, sidebar (drawer on phones), "Demo mode" badge, toasts.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { adminApi, DEMO } from "@/lib/admin/client";
import { DEMO_LOGIN, demoSignIn, demoSignOut, demoSignedIn, resetDemo } from "@/lib/admin/demo";
import { canUseArea, type AdminArea, type Role } from "@/lib/admin/roles";
import PasswordInput from "@/components/PasswordInput";
import { Button, cx, ErrorNote, Field, Input, inputCls, Loading } from "./ui";

type Toast = { id: number; text: string; kind: "ok" | "error" };
type Ctx = { email: string; role: Role; demo: boolean; toast: (text: string, kind?: "ok" | "error") => void; can: (a: AdminArea) => boolean };
const AdminCtx = createContext<Ctx>({ email: "", role: "customer", demo: DEMO, toast: () => {}, can: () => false });
export const useAdmin = () => useContext(AdminCtx);

const NAV: { href: string; label: string; area: AdminArea; icon: string }[] = [
  { href: "/admin", label: "Dashboard", area: "dashboard", icon: "M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" },
  { href: "/admin/orders", label: "Orders", area: "orders", icon: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4H6Zm-3 4h18M16 10a4 4 0 0 1-8 0" },
  { href: "/admin/products", label: "Products", area: "products", icon: "M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8" },
  { href: "/admin/categories", label: "Categories", area: "categories", icon: "M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 0h6v6h-6v-6Z" },
  { href: "/admin/customers", label: "Customers & users", area: "customers", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm13 10v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" },
  { href: "/admin/carts", label: "Abandoned carts", area: "carts", icon: "M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 7H6M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" },
  { href: "/admin/content", label: "Content & FAQs", area: "content", icon: "M4 4h16v16H4V4Zm4 4h8M8 12h8M8 16h5" },
  { href: "/admin/settings", label: "Settings", area: "settings", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" },
];

const Icon = ({ d, className = "h-5 w-5" }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

type State = { kind: "loading" } | { kind: "signin"; error?: string } | { kind: "denied"; error: string; email?: string } | { kind: "ok"; email: string; role: Role };

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toast = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  const check = useCallback(async () => {
    if (DEMO) { setState(demoSignedIn() ? { kind: "ok", email: DEMO_LOGIN.email, role: "admin" } : { kind: "signin" }); return; }
    const sb = getSupabase();
    const { data } = (await sb?.auth.getSession()) ?? { data: { session: null } };
    if (!data.session) { setState({ kind: "signin" }); return; }
    try {
      const me = await adminApi.me();
      setState({ kind: "ok", email: me.email, role: me.role });
    } catch (e) {
      setState({ kind: "denied", error: (e as Error).message, email: data.session.user.email ?? undefined });
    }
  }, []);
  useEffect(() => { check(); }, [check]);

  const signOut = async () => {
    if (DEMO) demoSignOut(); else await getSupabase()?.auth.signOut();
    setState({ kind: "signin" });
  };

  if (state.kind === "loading") return <Frame><div className="grid min-h-[60vh] place-items-center"><Loading label="Opening the admin panel…" /></div></Frame>;
  if (state.kind === "signin") return <Frame><SignIn error={state.error} onDone={check} onError={(e) => setState({ kind: "signin", error: e })} /></Frame>;
  if (state.kind === "denied") {
    return (
      <Frame>
        <div className="mx-auto mt-16 max-w-sm space-y-4 px-4">
          <ErrorNote>{state.error}</ErrorNote>
          {state.email && <p className="text-sm text-muted">Signed in as <b className="text-ink">{state.email}</b>. Ask the shop owner to give this account the admin or staff role.</p>}
          <Button variant="secondary" onClick={signOut} className="w-full">Sign out</Button>
        </div>
      </Frame>
    );
  }
  const ctx: Ctx = { email: state.email, role: state.role, demo: DEMO, toast, can: (a) => canUseArea({ role: state.role }, a) };
  return (
    <AdminCtx.Provider value={ctx}>
      <Layout onSignOut={signOut}>{children}</Layout>
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx("pointer-events-auto max-w-md rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg", t.kind === "ok" ? "bg-forest" : "bg-red-700")}>{t.text}</div>
        ))}
      </div>
    </AdminCtx.Provider>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#f7f7f5]">{children}</div>;
}

function DemoBadge({ className = "" }: { className?: string }) {
  if (!DEMO) return null;
  return <span className={cx("inline-flex items-center rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-ink", className)}>Demo mode</span>;
}

function SignIn({ error, onDone, onError }: { error?: string; onDone: () => void; onError: (e: string) => void }) {
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || "").trim();
    const password = String(f.get("password") || "");
    setBusy(true);
    try {
      if (DEMO) {
        if (!demoSignIn(email, password)) return onError("Wrong email or password. Use the demo login shown below.");
        return onDone();
      }
      const { error: err } = await getSupabase()!.auth.signInWithPassword({ email, password });
      if (err) return onError(err.message);
      onDone();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <img src="/images/logo.png" alt="Contemporary Gift" className="h-16 w-auto" />
        <h1 className="text-[22px] font-extrabold text-forest">Admin sign in</h1>
        <DemoBadge />
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-card">
        {error && <ErrorNote>{error}</ErrorNote>}
        <Field label="Email"><Input name="email" type="text" inputMode="email" autoComplete="username" required /></Field>
        <Field label="Password"><PasswordInput name="password" autoComplete="current-password" required className={inputCls} /></Field>
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
      {DEMO ? (
        <div className="mt-4 rounded-xl border border-lime bg-[#f8fae0] p-4 text-sm text-ink">
          <p className="font-bold">Demo mode: Supabase isn&apos;t connected yet.</p>
          <p className="mt-1">Sign in with <b>{DEMO_LOGIN.email}</b> / <b>{DEMO_LOGIN.password}</b>. Changes are saved in this browser only.</p>
        </div>
      ) : (
        <p className="mt-4 text-center text-xs text-muted">Use your shop account. Only admin and staff accounts can open this panel.</p>
      )}
      <Link href="/" className="mt-6 text-center text-sm font-semibold text-forest hover:text-pink">&larr; Back to the shop</Link>
    </div>
  );
}

function Layout({ children, onSignOut }: { children: React.ReactNode; onSignOut: () => void }) {
  const path = usePathname() ?? "/admin";
  const { email, role, can } = useAdmin();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const items = NAV.filter((n) => can(n.area));
  const current = items.find((n) => (n.href === "/admin" ? path === "/admin" : path.startsWith(n.href)));

  const nav = (
    <nav aria-label="Admin" className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 pb-4 pt-5">
        <img src="/images/logo.png" alt="" className="h-10 w-auto rounded bg-white p-1" />
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold text-white">Contemporary Gift</p>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">Admin panel</p>
        </div>
      </div>
      <ul className="flex-1 space-y-0.5 overflow-y-auto px-2">
        {items.map((n) => {
          const active = n === current;
          return (
            <li key={n.href}>
              <Link href={n.href} aria-current={active ? "page" : undefined} className={cx("flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-[14px] font-semibold transition", active ? "bg-white text-forest" : "text-white/85 hover:bg-white/10 hover:text-white")}>
                <Icon d={n.icon} className={cx("h-5 w-5 shrink-0", active ? "text-pink" : "")} />
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-white/10 p-3">
        <p className="truncate px-1 text-xs text-white/70">{email}</p>
        <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-lime">{role}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Link href="/" className="flex min-h-[38px] items-center justify-center rounded-lg bg-white/10 text-[13px] font-semibold text-white hover:bg-white/20">View shop</Link>
          <button type="button" onClick={onSignOut} className="min-h-[38px] rounded-lg bg-white/10 text-[13px] font-semibold text-white hover:bg-white/20">Sign out</button>
        </div>
        {DEMO && (
          <button type="button" onClick={() => { if (confirm("Reset the demo data to the starting products and orders?")) { resetDemo(); location.reload(); } }} className="mt-2 w-full text-[11px] font-semibold text-white/60 underline hover:text-white">
            Reset demo data
          </button>
        )}
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f7f5] lg:pl-[248px]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] bg-slate-nav lg:block">{nav}</aside>
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-white/95 px-3 py-2 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="grid h-11 w-11 place-items-center rounded-lg text-forest hover:bg-neutral-100">
          <Icon d="M4 6h16M4 12h16M4 18h16" className="h-6 w-6" />
        </button>
        <p className="min-w-0 flex-1 truncate text-[15px] font-bold text-forest">{current?.label ?? "Admin"}</p>
        <DemoBadge />
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[82%] max-w-[300px] bg-slate-nav shadow-2xl">{nav}</aside>
        </div>
      )}
      <div className="mx-auto max-w-[1200px] px-3 py-5 sm:px-5 lg:px-8 lg:py-8">
        {DEMO && (
          <div className="mb-4 hidden items-center gap-2 rounded-lg border border-lime bg-[#f8fae0] px-3 py-2 text-[13px] text-ink lg:flex">
            <DemoBadge /> Supabase isn&apos;t connected, so changes are kept in this browser only.
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/** Shown on admin-only pages to staff. */
export function AdminOnly({ area, children }: { area: AdminArea; children: React.ReactNode }) {
  const { can } = useAdmin();
  if (!can(area)) return <ErrorNote>Only an admin can open this page.</ErrorNote>;
  return <>{children}</>;
}
