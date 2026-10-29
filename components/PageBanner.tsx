import Link from "next/link";

/** Cream page-title banner with breadcrumb and leaf decoration (from the old site). */
export default function PageBanner({ title, crumbs }: { title: string; crumbs?: { label: string; href?: string }[] }) {
  const trail = [{ label: "Home", href: "/" }, ...(crumbs ?? [{ label: title }])];
  return (
    <section className="relative overflow-hidden bg-[#f8efe5]">
      <img src="/images/leaf-1.png" alt="" aria-hidden className="pointer-events-none absolute -bottom-2 -right-6 w-24 sm:w-36 lg:right-16 lg:w-48" />
      <div className="relative mx-auto max-w-site py-12 pl-4 pr-16 text-left sm:pr-28 lg:px-4 lg:py-20">
        <h1 className="break-words text-[28px] font-bold leading-tight text-forest min-[375px]:text-[30px] sm:text-4xl lg:text-[48px]">{title}</h1>
        <nav aria-label="Breadcrumb" className="mt-3 text-sm text-muted">
          {trail.map((c, i) => (
            <span key={i}>
              {i > 0 && <span className="mx-2" aria-hidden>&rsaquo;</span>}
              {c.href && i < trail.length - 1 ? <Link href={c.href} className="hover:text-pink">{c.label}</Link> : <span className="text-ink">{c.label}</span>}
            </span>
          ))}
        </nav>
      </div>
    </section>
  );
}

