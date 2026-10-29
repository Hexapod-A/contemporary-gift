"use client";

import { useState } from "react";
import { useSite } from "@/lib/site-context";

// Opens the visitor's email app with the message filled in.
// To receive messages directly, swap this for a Supabase insert or a form service.
export default function ContactForm() {
  const site = useSite();
  const [sent, setSent] = useState(false);
  return (
    <form
      className="mt-6 grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const body = `Name: ${f.get("name")}\nPhone: ${f.get("phone")}\nEmail: ${f.get("email")}\n\n${f.get("message")}`;
        window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(String(f.get("subject") || "Website enquiry"))}&body=${encodeURIComponent(body)}`;
        setSent(true);
      }}
    >
      <label><span className="sr-only">Your name</span><input name="name" required placeholder="Your name" className="field" /></label>
      <label><span className="sr-only">Email</span><input name="email" type="email" required placeholder="Email address" className="field" /></label>
      <label><span className="sr-only">Phone</span><input name="phone" type="tel" placeholder="Phone number" className="field" /></label>
      <label><span className="sr-only">Subject</span><input name="subject" placeholder="Subject" className="field" /></label>
      <label className="sm:col-span-2"><span className="sr-only">Message</span><textarea name="message" required rows={6} placeholder="Your message" className="field" /></label>
      <div className="sm:col-span-2">
        <button type="submit" className="btn-pink px-10">Send message</button>
        {sent && <p role="status" className="mt-3 text-sm text-forest">Your email app should open with your message ready to send.</p>}
      </div>
    </form>
  );
}
