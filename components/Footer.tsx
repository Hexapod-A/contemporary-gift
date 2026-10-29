import Link from "next/link";
import { categories as defaultCategories, type Category } from "@/data/products";
import { site as defaultSite, type Site } from "@/lib/site";
import { FacebookIcon, HeadsetIcon, InstagramIcon, TwitterIcon, YoutubeIcon } from "./Icons";
import BackToTop from "./BackToTop";

export default function Footer({ site = defaultSite, categories = defaultCategories }: { site?: Site; categories?: Category[] }) {
  const col = "text-[15px] font-bold uppercase tracking-wider text-white";
  const link = "block py-1.5 text-sm text-white/70 transition hover:text-pink-soft";
  return (
    <footer className="bg-indigo-footer pb-20 text-white lg:pb-0">
      <div className="mx-auto max-w-site px-4">
        <div className="grid gap-8 border-b border-white/10 py-10 text-center md:grid-cols-3 md:items-center md:text-left">
          {site.phone ? (<a href={site.phoneHref} className="flex flex-col items-center gap-3 md:flex-row">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-white/10 text-pink-soft"><HeadsetIcon className="h-7 w-7" /></span>
            <span><span className="block text-sm font-bold uppercase tracking-wider">Call us 24/7</span><span className="text-xl font-bold text-pink-soft">{site.phone}</span></span>
          </a>) : <span className="hidden md:block" />}
          <div className="flex flex-col items-center gap-3 md:flex-row md:justify-center">
            <span className="text-sm font-bold uppercase tracking-wider">Follow us</span>
            <div className="flex gap-2">
              {[
                { href: site.socials.facebook, label: "Facebook", icon: <FacebookIcon /> },
                { href: site.socials.youtube, label: "Youtube", icon: <YoutubeIcon /> },
                { href: site.socials.twitter, label: "Twitter", icon: <TwitterIcon /> },
                { href: site.socials.instagram, label: "Instagram", icon: <InstagramIcon /> },
              ].map((s) => (
                <a key={s.label} href={s.href} aria-label={s.label} target="_blank" rel="noopener noreferrer" className="grid h-10 w-10 place-items-center rounded-full bg-pink text-white transition hover:bg-white hover:text-pink">{s.icon}</a>
              ))}
            </div>
          </div>
          <div className="flex justify-center md:justify-end">
            <img src="/images/payment.png" alt="Payment methods: Mastercard, PayPal, Skrill, Klarna, Amazon Pay, Visa" className="h-auto w-[260px]" loading="lazy" />
          </div>
        </div>

        <div className="grid gap-10 py-12 text-center sm:grid-cols-2 sm:text-left lg:grid-cols-4">
          <div>
            <h2 className={col}>Store Location</h2>
            {site.address ? <p className="mt-4 text-sm leading-7 text-white/70">{site.address}, Nigeria</p> : <div className="mt-4" />}
            <a href={`mailto:${site.email}`} className="mt-1 block text-sm text-pink-soft hover:underline">{site.email}</a>
          </div>
          <div>
            <h2 className={col}>Information</h2>
            <nav className="mt-3" aria-label="Information">
              <Link href="/about" className={link}>About us</Link>
              <Link href="/faq" className={link}>FAQs</Link>
              <Link href="/cart" className={link}>Check out</Link>
              <Link href="/contact" className={link}>Contact</Link>
              <Link href="/about#delivery" className={link}>Service</Link>
            </nav>
          </div>
          <div>
            <h2 className={col}>My Account</h2>
            <nav className="mt-3" aria-label="My account">
              <Link href="/account" className={link}>My Account</Link>
              <Link href="/contact" className={link}>Contact</Link>
              <Link href="/cart" className={link}>Shopping cart</Link>
              <Link href="/shop" className={link}>Shop</Link>
            </nav>
          </div>
          <div>
            <h2 className={col}>Categories</h2>
            <nav className="mt-3" aria-label="Categories">
              {categories.slice(0, 6).map((c) => (<Link key={c.slug} href={`/shop?category=${c.slug}`} className={link}>{c.name}</Link>))}
            </nav>
          </div>
        </div>
      </div>
      <div className="bg-indigo-deep px-4 py-5 text-center text-[13px] text-white/70 sm:text-sm">
        Copyright &copy; {new Date().getFullYear()} <span className="text-pink-soft">{site.copyright}</span>. All Right Reserved.
      </div>
      <BackToTop />
    </footer>
  );
}
