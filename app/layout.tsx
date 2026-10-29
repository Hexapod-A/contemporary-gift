import type { Metadata, Viewport } from "next";
import { Cinzel, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MobileBar from "@/components/MobileBar";
import ChatBot from "@/components/ChatBot";
import { CartProvider } from "@/components/CartProvider";
import SiteChrome from "@/components/SiteChrome";
import { site } from "@/lib/site";
import { getCategories } from "@/lib/catalog";
import { getFaqs, getSite } from "@/lib/settings";
import { SiteProvider } from "@/lib/site-context";

// Store details, FAQs and categories saved in the admin panel refresh every 5 minutes
// (and straight away when they are saved there).
export const revalidate = 300;

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair", display: "swap" });
const cinzel = Cinzel({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-cinzel", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://contemporarygift.sites.tab.bot"),
  title: { default: `${site.name} | Groceries, Skincare & Household Essentials From The UK And US`, template: `%s | ${site.name}` },
  description: "Groceries, skincare and household essentials from the UK and US, delivered in Lagos.",
  icons: { icon: "/images/logo.png" },
  openGraph: { title: site.name, description: site.tagline, images: ["/og.png"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#e0457b" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [live, faqs, categories] = await Promise.all([getSite(), getFaqs(), getCategories()]);
  return (
    <html lang="en" className={`${jakarta.variable} ${playfair.variable} ${cinzel.variable}`}>
      <body>
        <SiteProvider value={{ site: live, faqs, categories }}>
          <CartProvider>
            <SiteChrome header={<Header />} footer={<><Footer site={live} categories={categories} /><MobileBar /><ChatBot /></>}>
              {children}
            </SiteChrome>
          </CartProvider>
        </SiteProvider>
      </body>
    </html>
  );
}
