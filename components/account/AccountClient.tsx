"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import PasswordInput from "@/components/PasswordInput";
import { naira } from "@/lib/format";
import { useSite } from "@/lib/site-context";
import { getSupabase, hasSupabase } from "@/lib/supabase";

type Order = { id: number; reference: string; amount: number; status: string; created_at: string; order_items: { product_name: string; quantity: number }[] };

export default function AccountClient() {
  const site = useSite();
  const sb = getSupabase();
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [recovering, setRecovering] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getUser().then(({ data }) => setUser(data.user));
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setUser(session?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, [sb]);

  useEffect(() => {
    if (!sb || !user) return;
    sb.from("orders").select("id,reference,amount,status,created_at,order_items(product_name,quantity)").order("created_at", { ascending: false })
      .then(({ data }) => setOrders((data as Order[]) ?? []));
  }, [sb, user]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!sb) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password") ?? "");
    setBusy(true); setMsg(null);
    if (mode === "forgot") {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/account` });
      setBusy(false);
      setMsg(error ? error.message : "If that email has an account, we've sent a link to reset your password. Check your inbox and spam.");
      return;
    }
    const { error } = mode === "login"
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password, options: { data: { full_name: String(f.get("name") ?? "") } } });
    setBusy(false);
    if (error) setMsg(error.message);
    else if (mode === "signup") setMsg("Account created. Check your email to confirm, then sign in.");
  };

  const saveNewPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!sb) return;
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    setBusy(true); setMsg(null);
    const { error } = await sb.auth.updateUser({ password });
    setBusy(false);
    if (error) setMsg(error.message);
    else { setRecovering(false); setMsg("Password changed. You're signed in."); }
  };

  if (user && recovering) {
    return (
      <section className="mx-auto max-w-md px-4 py-12 lg:py-16">
        <h2 className="text-2xl font-bold text-forest">Choose a new password</h2>
        <form onSubmit={saveNewPassword} className="mt-6 space-y-3">
          <label className="block"><span className="mb-1 block text-sm font-semibold">New password</span><PasswordInput name="password" minLength={6} required autoComplete="new-password" className="field" /></label>
          <button type="submit" disabled={busy} className="btn-pink w-full py-3.5 disabled:opacity-60">{busy ? "Please wait..." : "Save new password"}</button>
        </form>
        {msg && <p role="status" className="mt-4 text-sm text-pink-dark">{msg}</p>}
      </section>
    );
  }

  if (user) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12 lg:py-16">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-cream p-6">
          <div><p className="text-sm text-muted">Signed in as</p><p className="text-lg font-bold text-forest">{user.email}</p></div>
          <button type="button" onClick={() => sb?.auth.signOut()} className="btn-forest">Sign out</button>
        </div>
        <h2 className="mt-10 text-2xl font-bold text-forest">Your orders</h2>
        {orders.length ? (
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-semibold">{o.reference}</p>
                  <p className="text-sm text-muted">{new Date(o.created_at).toLocaleDateString("en-NG")} &middot; {o.order_items.map((i) => `${i.quantity} x ${i.product_name}`).join(", ")}</p>
                </div>
                <div className="text-right"><p className="font-bold text-price">{naira(o.amount)}</p><p className="text-xs uppercase text-muted">{o.status}</p></div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-muted">No orders yet. <Link href="/shop" className="font-semibold text-pink">Start shopping</Link></p>
        )}
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md px-4 py-12 lg:py-16">
      <div className="flex rounded-full bg-cream p-1">
        {(["login", "signup"] as const).map((m) => (
          <button key={m} type="button" onClick={() => { setMode(m); setMsg(null); }} className={`flex-1 rounded-full py-2.5 text-sm font-bold transition ${mode === m || (m === "login" && mode === "forgot") ? "bg-pink text-white" : "text-ink"}`}>
            {m === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="mt-6 space-y-3">
        {mode === "signup" && <label className="block"><span className="mb-1 block text-sm font-semibold">Full name</span><input name="name" className="field" /></label>}
        <label className="block"><span className="mb-1 block text-sm font-semibold">Email address</span><input name="email" type="email" required className="field" /></label>
        {mode !== "forgot" && <label className="block"><span className="mb-1 block text-sm font-semibold">Password</span><PasswordInput name="password" minLength={6} required autoComplete={mode === "login" ? "current-password" : "new-password"} className="field" /></label>}
        {mode === "forgot" && <p className="text-sm text-muted">Enter your email and we&apos;ll send you a link to reset your password.</p>}
        <button type="submit" disabled={busy || !hasSupabase} className="btn-pink w-full py-3.5 disabled:opacity-60">{busy ? "Please wait..." : mode === "login" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}</button>
        {mode === "login" && <button type="button" onClick={() => { setMode("forgot"); setMsg(null); }} className="block w-full text-center text-sm font-semibold text-pink">Forgot password?</button>}
        {mode === "forgot" && <button type="button" onClick={() => { setMode("login"); setMsg(null); }} className="block w-full text-center text-sm font-semibold text-pink">Back to sign in</button>}
      </form>
      {!hasSupabase && <p className="mt-4 rounded-lg bg-pink-cream p-4 text-sm text-ink">Customer accounts are coming soon. For order updates, {site.phone ? <>call or WhatsApp us on <a href={site.phoneHref} className="font-semibold text-pink">{site.phone}</a></> : <>email us at <a href={`mailto:${site.email}`} className="font-semibold text-pink">{site.email}</a></>}.</p>}
      {msg && <p role="status" className="mt-4 text-sm text-pink-dark">{msg}</p>}
    </section>
  );
}
