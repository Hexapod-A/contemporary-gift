"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "./CartProvider";
import { CloseIcon, HeartIcon, SearchIcon, ShopIcon, UserIcon } from "./Icons";

/** Sticky bottom bar on phones: Shop / Account / Search / Wishlist (as on the old site). */
export default function MobileBar() {
  const [searching, setSearching] = useState(false);
  const { wishlist } = useCart();
  const router = useRouter();
  const item = "flex flex-1 flex-col items-center gap-1 py-2.5 text-[12px] font-medium text-ink";
  return (
    <>
      <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-40 flex divide-x divide-line border-t border-line bg-cream-bar pb-[env(safe-area-inset-bottom)] lg:hidden">
        <Link href="/shop" className={item}><ShopIcon />Shop</Link>
        <Link href="/account" className={item}><UserIcon />Account</Link>
        <button type="button" onClick={() => setSearching(true)} className={item}><SearchIcon />Search</button>
        <Link href="/wishlist" className={`${item} relative`}>
          <span className="relative"><HeartIcon /><span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-pink px-1 text-[9px] font-bold text-white">{wishlist.length}</span></span>
          Wishlist
        </Link>
      </nav>
      {searching && (
        <div role="dialog" aria-label="Search" className="fixed inset-0 z-[60] bg-white p-5 lg:hidden">
          <div className="flex items-center justify-between">
            <p className="text-lg font-bold text-forest">Search</p>
            <button type="button" aria-label="Close search" onClick={() => setSearching(false)} className="grid h-10 w-10 place-items-center"><CloseIcon /></button>
          </div>
          <form
            role="search"
            className="mt-4 flex items-center rounded-full border border-line"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get("q")?.toString().trim();
              setSearching(false);
              router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
            }}
          >
            <label htmlFor="bar-q" className="sr-only">Search products</label>
            <input id="bar-q" name="q" autoFocus placeholder="Search for products..." className="h-12 flex-1 bg-transparent px-5 text-base outline-none" />
            <button type="submit" aria-label="Search" className="mr-1 grid h-10 w-10 place-items-center rounded-full bg-pink text-white"><SearchIcon /></button>
          </form>
          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            {["Ribena", "Buldak", "Shin Ramyun", "Walkers", "Maryland"].map((s) => (
              <button key={s} type="button" onClick={() => { setSearching(false); router.push(`/shop?q=${s.toLowerCase()}`); }} className="rounded-full bg-pink-cream px-4 py-2 text-ink">{s}</button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
