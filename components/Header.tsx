"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCategories, useSite } from "@/lib/site-context";
import { useCart } from "./CartProvider";
import { CartIcon, ChevronRight, CloseIcon, HeadsetIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./Icons";

export const nav = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/contact", label: "Contact" },
  { href: "/about", label: "About us" },
  { href: "/faq", label: "Faqs" },
];

export default function Header() {
  const site = useSite();
  const categories = useCategories();
  const [open, setOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const { count, wishlist } = useCart();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => { setOpen(false); setCatsOpen(false); }, [pathname]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; }, [open]);

  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get("q")?.toString().trim();
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  };

  return (
    <header className="relative z-40 bg-white">
      {/* Mobile header: hamburger, centred logo, cart */}
      <div className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
        <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="grid h-10 w-10 place-items-center text-ink"><MenuIcon className="h-6 w-6" /></button>
        <Link href="/" aria-label={site.name}><img src="/images/logo.png" alt={site.name} className="h-14 w-auto" /></Link>
        <Link href="/cart" aria-label={`Cart, ${count} items`} className="relative grid h-10 w-10 place-items-center rounded-full bg-pink-cream text-ink">
          <CartIcon className="h-5 w-5" />
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-pink px-1 text-[10px] font-bold text-white">{count}</span>
        </Link>
      </div>

      {/* Desktop header */}
      <div className="hidden bg-pink-cream/60 lg:block">
        <div className="mx-auto flex max-w-site items-center gap-8 px-4 py-4">
          <Link href="/" aria-label={site.name} className="shrink-0"><img src="/images/logo.png" alt={site.name} className="h-[84px] w-auto" /></Link>
          <form onSubmit={onSearch} role="search" className="flex flex-1 items-center overflow-hidden rounded-full border border-line bg-white">
            <label htmlFor="desk-q" className="sr-only">Search products</label>
            <input id="desk-q" name="q" placeholder="Search for products..." className="h-12 flex-1 bg-transparent px-6 text-sm outline-none" />
            <button type="submit" aria-label="Search" className="mr-1 grid h-10 w-10 place-items-center rounded-full bg-pink text-white hover:bg-pink-dark"><SearchIcon /></button>
          </form>
          {site.phone && (<a href={site.phoneHref} className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-pink"><HeadsetIcon className="h-6 w-6" /></span>
            <span className="leading-tight"><span className="block text-[11px] font-bold uppercase tracking-wider text-muted">Call us 24/7</span><span className="text-[17px] font-bold text-forest">{site.phone}</span></span>
          </a>)}
          <div className="flex items-center gap-2">
            <Link href="/account" aria-label="Account" className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink hover:text-pink"><UserIcon /></Link>
            <Link href="/wishlist" aria-label="Wishlist" className="relative grid h-11 w-11 place-items-center rounded-full bg-white text-ink hover:text-pink">
              <HeartIcon /><span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1 text-[10px] font-bold text-ink">{wishlist.length}</span>
            </Link>
            <Link href="/cart" aria-label="Cart" className="relative grid h-11 w-11 place-items-center rounded-full bg-white text-ink hover:text-pink">
              <CartIcon /><span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-pink px-1 text-[10px] font-bold text-white">{count}</span>
            </Link>
          </div>
        </div>
        <div className="bg-slate-nav">
          <div className="mx-auto flex max-w-site items-center gap-8 px-4">
            <div className="relative">
              <button type="button" onClick={() => setCatsOpen((v) => !v)} aria-expanded={catsOpen} className="flex h-[52px] w-64 items-center gap-3 bg-lime px-5 text-sm font-bold uppercase tracking-wide text-ink hover:bg-lime-dark">
                <MenuIcon /> All Categories
              </button>
              {catsOpen && (
                <ul className="absolute left-0 top-full w-64 border border-line bg-white py-2 shadow-card">
                  {categories.map((c) => (
                    <li key={c.slug}><Link href={`/shop?category=${c.slug}`} className="flex items-center justify-between px-5 py-2.5 text-sm hover:bg-pink-cream hover:text-pink">{c.name}<ChevronRight /></Link></li>
                  ))}
                </ul>
              )}
            </div>
            <nav aria-label="Main" className="flex gap-9">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className={`py-4 text-[15px] font-semibold text-white transition hover:text-lime ${pathname === n.href ? "text-lime" : ""}`}>{n.label}</Link>
              ))}
            </nav>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      <div className={`fixed inset-0 z-50 bg-black/50 transition lg:hidden ${open ? "visible opacity-100" : "invisible opacity-0"}`} onClick={() => setOpen(false)} />
      <aside aria-label="Menu" className={`fixed inset-y-0 left-0 z-50 w-[82%] max-w-[330px] overflow-y-auto bg-white shadow-xl transition-transform duration-300 lg:hidden ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <img src="/images/logo.png" alt={site.name} className="h-12 w-auto" />
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center"><CloseIcon /></button>
        </div>
        <form onSubmit={onSearch} role="search" className="m-5 flex items-center rounded-full border border-line">
          <label htmlFor="mob-q" className="sr-only">Search products</label>
          <input id="mob-q" name="q" placeholder="Search products..." className="h-11 flex-1 bg-transparent px-4 text-sm outline-none" />
          <button type="submit" aria-label="Search" className="mr-1 grid h-9 w-9 place-items-center rounded-full bg-pink text-white"><SearchIcon className="h-4 w-4" /></button>
        </form>
        <p className="px-5 pb-2 text-xs font-bold uppercase tracking-wider text-muted">Main Menu</p>
        <nav aria-label="Mobile" className="px-5">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="block border-b border-line py-3.5 text-[15px] font-semibold text-ink hover:text-pink">{n.label}</Link>
          ))}
          <Link href="/account" className="block border-b border-line py-3.5 text-[15px] font-semibold text-ink hover:text-pink">My Account</Link>
        </nav>
        <p className="px-5 pt-6 text-xs font-bold uppercase tracking-wider text-muted">Categories</p>
        <ul className="px-5 pb-8">
          {categories.map((c) => (<li key={c.slug}><Link href={`/shop?category=${c.slug}`} className="block py-2 text-sm text-ink hover:text-pink">{c.name}</Link></li>))}
        </ul>
      </aside>
    </header>
  );
}
