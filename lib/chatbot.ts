// The FAQ chat bubble's brain: plain keyword + fuzzy matching, no paid AI service.
// Answers come from John's FAQ entries (data/faq.ts) and the shop details in lib/site.ts.
import { faqs as defaultFaqs, type Faq } from "../data/faq";
import { site as defaultSite, type Site } from "./site";

// The FAQ list and shop details the answers come from: the ones saved in the admin panel when
// the bubble passes them in, otherwise data/faq.ts and lib/site.ts.
let site: Site = defaultSite;
let faqs: Faq[] = defaultFaqs;

export type BotReply = { text: string; topic: string; showContact?: boolean };

const STOP = new Set("a an the i im me my we our you your u do does did can could would will is are was be to of in on at for and or it its this that yours with has any there what how when which who please pls plz hi hey hello".split(" "));

// Words people use for the same thing, mapped to one keyword.
const SYN: Record<string, string> = {
  deliver: "delivery", delivers: "delivery", delivering: "delivery", delivered: "delivery", ship: "delivery", shipping: "delivery", ships: "delivery",
  dispatch: "delivery", send: "delivery", doorstep: "delivery", courier: "delivery", waybill: "delivery", logistics: "delivery",
  original: "authentic", genuine: "authentic", real: "authentic", fake: "authentic", legit: "authentic", counterfeit: "authentic",
  import: "imported", imports: "imported", source: "imported", sourced: "imported", come: "imported", comes: "imported", country: "imported", usa: "us", america: "us", uk: "uk", britain: "uk", england: "uk",
  restock: "restock", restocking: "restock", restocked: "restock", "back": "restock", replenish: "restock", shipment: "restock", shipments: "restock",
  available: "availability", availability: "availability", stock: "availability", "in-stock": "availability", have: "availability", sold: "availability",
  retail: "retail", retailer: "retail", wholesale: "retail", bulk: "retail", individual: "retail", buy: "retail",
  selling: "sell", sells: "sell", product: "products", items: "products", item: "products", types: "products", range: "products", drinks: "products", snacks: "products", cereal: "products", cereals: "products",
  open: "hours", opening: "hours", close: "hours", closing: "hours", closed: "hours", hour: "hours", time: "hours", times: "hours", saturday: "hours", sunday: "hours", monday: "hours", weekend: "hours", today: "hours",
  contact: "contact", call: "contact", phone: "contact", number: "contact", email: "contact", mail: "contact", whatsapp: "contact", reach: "contact", talk: "contact", speak: "contact", support: "contact",
  address: "location", located: "location", location: "location", store: "location", shop: "location", visit: "location", directions: "location", find: "location",
  pay: "payment", payment: "payment", payments: "payment", card: "payment", transfer: "payment", paystack: "payment", checkout: "payment",
  fee: "fee", fees: "fee", cost: "fee", charge: "fee", charges: "fee", free: "fee",
};

// Keywords that point at each FAQ entry (same order as data/faq.ts) and at the shop-details answers.
const TOPICS: { topic: string; keys: string[]; faq?: number }[] = [
  { topic: "origin", keys: ["imported", "from", "where", "us", "uk", "brands", "suppliers"], faq: 0 },
  { topic: "authentic", keys: ["authentic", "quality"], faq: 1 },
  { topic: "retail", keys: ["retail"], faq: 2 },
  { topic: "products", keys: ["products", "sell", "variety", "beverages", "chocolates", "dairy", "juices", "pantry"], faq: 3 },
  { topic: "availability", keys: ["availability", "check", "before", "visiting", "out"], faq: 4 },
  { topic: "delivery", keys: ["delivery", "location", "fee"], faq: 5 },
  { topic: "restock", keys: ["restock", "new", "often", "arrive", "arrival"], faq: 6 },
  { topic: "contact", keys: ["contact", "social", "instagram", "facebook"], faq: 7 },
  { topic: "hours", keys: ["hours"] },
  { topic: "location", keys: ["location"] },
  { topic: "payment", keys: ["payment"] },
];

export function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function lev(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

const VOCAB = Array.from(new Set([...Object.keys(SYN), ...TOPICS.flatMap((t) => t.keys)]));

/** Maps a word to its keyword, forgiving small typos ("delivary", "authentik"). */
export function canon(word: string): string {
  if (SYN[word]) return SYN[word];
  if (VOCAB.includes(word)) return word;
  if (word.length >= 5) {
    let best = "", bestD = 99;
    for (const v of VOCAB) {
      if (Math.abs(v.length - word.length) > 2) continue;
      const d = lev(word, v);
      if (d < bestD) { bestD = d; best = v; }
    }
    const allowed = word.length >= 7 ? 2 : 1;
    if (best && bestD <= allowed) return SYN[best] ?? best;
  }
  if (word.endsWith("s") && word.length > 4) return canon(word.slice(0, -1));
  return word;
}

/** Best topic for a question, with a score (0 = nothing matched). */
export function matchTopic(question: string): { topic: string | null; score: number } {
  const words = normalize(question);
  const keys = words.filter((w) => !STOP.has(w)).map(canon);
  // FAQ question wording counts too, so "where do your products come from" finds the right entry.
  let best: string | null = null, bestScore = 0;
  for (const t of TOPICS) {
    let score = 0;
    // The first keyword of a topic is its strongest signal; "products" is generic, so it weighs less.
    const primary = t.topic === "products" ? 1.5 : 3;
    for (const k of keys) if (t.keys.includes(k)) score += t.keys[0] === k ? primary : 1;
    if (t.faq != null && faqs[t.faq]) {
      const qWords = new Set(normalize(faqs[t.faq].q).filter((w) => !STOP.has(w)).map(canon));
      for (const k of keys) if (k !== "products" && qWords.has(k)) score += 0.5;
    }
    if (score > bestScore) { bestScore = score; best = t.topic; }
  }
  return { topic: bestScore >= 1 ? best : null, score: bestScore };
}

function contactLines(): string[] {
  const lines: string[] = [];
  if (site.phone) lines.push(`Phone: ${site.phone}`);
  if (site.whatsappLabel) lines.push(`WhatsApp: ${site.whatsappLabel}`);
  if (site.email) lines.push(`Email: ${site.email}`);
  return lines;
}

const hoursText = () => `Our business hours:\n${site.hours.join("\n")}`;

function sentence(f: Faq) {
  return f.a;
}

/** The reply the chat bubble shows for a question. */
export function reply(question: string, ctx?: { site?: Site; faqs?: Faq[] }): BotReply {
  site = ctx?.site ?? defaultSite;
  faqs = ctx?.faqs?.length ? ctx.faqs : defaultFaqs;
  const words = normalize(question);
  if (!words.length) return { text: "Type a question, or tap one of the suggestions below.", topic: "empty" };
  const meaningful = words.filter((w) => !STOP.has(w));
  if (!meaningful.length && words.some((w) => ["hi", "hey", "hello"].includes(w))) {
    return { text: `Hello! Welcome to ${site.name}. Ask me about our products, delivery, store hours or how to reach us.`, topic: "greeting" };
  }
  if (meaningful.every((w) => /^(thanks?|thank|thx|ok|okay|cool|great|bye|goodbye)$/.test(w))) {
    return { text: "You're welcome! Anything else I can help with?", topic: "thanks" };
  }

  const { topic } = matchTopic(question);
  const t = TOPICS.find((x) => x.topic === topic);
  if (t?.faq != null && faqs[t.faq]) {
    const f = faqs[t.faq];
    let text = sentence(f);
    if (topic === "contact") {
      const c = contactLines();
      if (c.length) text += `\n\n${c.join("\n")}`;
    }
    return { text, topic: topic!, showContact: topic === "delivery" || topic === "availability" || topic === "contact" };
  }
  if (topic === "hours") return { text: hoursText(), topic };
  if (topic === "location") {
    const where = site.address ? `${site.address}, Nigeria` : null;
    const text = where
      ? `You can visit us at ${where}.\n\n${hoursText()}`
      : `Our store address will be listed here soon. Please contact us for directions.\n\n${hoursText()}`;
    return { text, topic, showContact: true };
  }
  if (topic === "payment") {
    return { text: "You can pay securely online at checkout through Paystack (card, bank transfer or USSD). Add items to your cart, fill in your details and pay.", topic };
  }
  return {
    text: "Sorry, I don't have an answer for that yet. Our team will be happy to help. Reach us on WhatsApp or through the contact page.",
    topic: "fallback",
    showContact: true,
  };
}

export const quickReplies = ["Do you deliver?", "Opening hours", "Are your products authentic?", "What do you sell?", "Where are you located?", "How can I contact you?"];
