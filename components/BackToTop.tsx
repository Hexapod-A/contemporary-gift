"use client";

import { useEffect, useState } from "react";
import { ChevronUp } from "./Icons";

export default function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 600);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <button
      type="button"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={`fixed bottom-20 right-4 z-30 grid h-11 w-11 place-items-center rounded-md bg-lime text-ink shadow-lg transition lg:bottom-6 ${show ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <ChevronUp />
    </button>
  );
}
