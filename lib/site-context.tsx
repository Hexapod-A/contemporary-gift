"use client";

import { createContext, useContext } from "react";
import { categories as defaultCategories, type Category } from "@/data/products";
import { faqs as defaultFaqs, type Faq } from "@/data/faq";
import { site as defaultSite, type Site } from "./site";

type Ctx = { site: Site; faqs: Faq[]; categories: Category[] };
const SiteContext = createContext<Ctx>({ site: defaultSite, faqs: defaultFaqs, categories: defaultCategories });

/** Hands the saved store details (or the lib/site.ts defaults) to the client components. */
export function SiteProvider({ value, children }: { value: Ctx; children: React.ReactNode }) {
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}
export const useSite = () => useContext(SiteContext).site;
export const useFaqs = () => useContext(SiteContext).faqs;
export const useCategories = () => useContext(SiteContext).categories;
