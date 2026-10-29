"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { quickReplies, reply } from "@/lib/chatbot";
import { useFaqs, useSite } from "@/lib/site-context";

// Floating FAQ helper (bottom-right). Answers from data/faq.ts + lib/site.ts in the browser,
// so it works on the static site too. No AI service, no keys.
type Msg = { from: "bot" | "me"; text: string; contact?: boolean };

const greetingFor = (name: string): Msg => ({ from: "bot", text: `Hi! Welcome to ${name}. Ask me about our products, delivery, store hours or how to reach us.` });

function ChatIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
      <path d="M8.5 11h.01M12 11h.01M15.5 11h.01" strokeWidth="2.6" />
    </svg>
  );
}

function ContactActions() {
  const site = useSite();
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {site.whatsapp && (
        <a href={site.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[36px] items-center rounded-full bg-[#25D366] px-3.5 text-[13px] font-semibold text-white hover:opacity-90">
          Chat with us on WhatsApp
        </a>
      )}
      <Link href="/contact" className="inline-flex min-h-[36px] items-center rounded-full border border-forest px-3.5 text-[13px] font-semibold text-forest hover:bg-forest hover:text-white">
        Contact us
      </Link>
    </div>
  );
}

export default function ChatBot() {
  const site = useSite();
  const faqs = useFaqs();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(() => [greetingFor(site.name)]);
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, open]);

  const ask = (q: string) => {
    const question = q.trim();
    if (!question) return;
    const r = reply(question, { site, faqs });
    setMsgs((m) => [...m, { from: "me", text: question }, { from: "bot", text: r.text, contact: r.showContact }]);
    setText("");
  };

  return (
    <>
      <button
        type="button"
        aria-label={open ? "Close chat" : "Chat with us"}
        aria-expanded={open}
        aria-controls="cg-chat"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-[calc(136px+env(safe-area-inset-bottom))] right-4 z-40 grid h-12 w-12 place-items-center rounded-full bg-pink text-white shadow-lg ring-4 ring-white/70 transition hover:bg-pink-dark lg:bottom-[84px]"
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        ) : (
          <ChatIcon className="h-6 w-6" />
        )}
      </button>

      {open && (
        <section
          id="cg-chat"
          role="dialog"
          aria-label="Questions and answers"
          className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 flex max-h-[min(540px,calc(100dvh-170px))] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl sm:left-auto sm:right-4 sm:w-[370px] lg:bottom-[144px]"
        >
          <header className="flex items-center gap-3 bg-forest px-4 py-3 text-white">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15"><ChatIcon className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-bold leading-tight">{site.name}</p>
              <p className="text-[12px] text-white/80">Ask us a question</p>
            </div>
            <button type="button" aria-label="Close chat" onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/15">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </header>

          <div ref={listRef} aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-cream/50 px-3 py-4">
            {msgs.map((m, i) => (
              <div key={i} className={m.from === "me" ? "flex justify-end" : "flex justify-start"}>
                <div className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-3.5 py-2.5 text-[14px] leading-[1.45] ${m.from === "me" ? "rounded-br-sm bg-pink text-white" : "rounded-bl-sm bg-white text-ink shadow-sm"}`}>
                  {m.text}
                  {m.contact && <ContactActions />}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-line bg-white px-3 pt-2.5">
            <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden" aria-label="Suggested questions">
              {quickReplies.map((q) => (
                <button key={q} type="button" onClick={() => ask(q)} className="min-h-[32px] shrink-0 whitespace-nowrap rounded-full border border-pink/40 bg-pink-cream px-3 text-[12.5px] font-medium text-ink transition hover:border-pink hover:bg-pink hover:text-white">
                  {q}
                </button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex items-center gap-2 py-2.5">
              <label htmlFor="cg-chat-input" className="sr-only">Your question</label>
              <input
                id="cg-chat-input"
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type your question"
                autoComplete="off"
                className="h-11 min-w-0 flex-1 rounded-full border border-line px-4 text-[16px] outline-none focus:border-pink"
              />
              <button type="submit" aria-label="Send" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-forest text-white hover:bg-forest-light">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" /></svg>
              </button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}
