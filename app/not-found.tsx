import Link from "next/link";
import PageBanner from "@/components/PageBanner";

export default function NotFound() {
  return (
    <>
      <PageBanner title="Page not found" crumbs={[{ label: "404" }]} />
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-lg text-forest">We couldn&rsquo;t find that page.</p>
        <Link href="/shop" className="btn-pink mt-6">Go to shop</Link>
      </section>
    </>
  );
}
