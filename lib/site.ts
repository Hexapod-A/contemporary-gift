// Shop details used across the header, footer and contact page.
// These are the defaults: anything saved in the admin panel (Content / Settings) overrides them.
export const site = {
  name: "Contemporary Gift",
  // Hero lines, word for word from the old homepage.
  heroScript: "Contemporary Gifts",
  heroTitle: "Groceries, Skincare, And Household Essentials From The UK And US.",
  tagline: "Groceries, skincare and household essentials from the UK and US.",
  // The two offer banners near the bottom of the homepage.
  sale1Script: "Summer Sale",
  sale1Title: "Get Everything You Need",
  sale2Script: "July Offer",
  sale2Title: "Shop With Up To 50% Off",
  phone: "", // TODO: put the shop's phone number here, e.g. "0801 234 5678" (hidden on the site while empty)
  phoneHref: "", // TODO: the same number for tapping to call, e.g. "tel:+2348012345678"
  whatsapp: "", // TODO: the shop's WhatsApp link, e.g. "https://wa.me/2348012345678" (hidden while empty)
  whatsappLabel: "", // TODO: the WhatsApp number as it should be shown, e.g. "0801 234 5678"
  email: "info@contemporarygifts.ng",
  address: "", // TODO: the store address, e.g. "12 Example Street, Lagos" — shown as "<address>, Nigeria" (hidden while empty)
  hours: ["MONDAY – FRIDAY: 8:00 AM – 6:00 PM", "SATURDAY: 8:00 AM – 4:00 PM"],
  deliveryFee: 3500, // flat delivery fee in Naira, added at checkout
  freeDeliveryFrom: 100000, // orders at or above this amount ship free
  mapEmbed: "https://www.google.com/maps?q=Gbagada,+Lagos&output=embed", // TODO: point at the real store
  copyright: "Contemporary Gifts",
  socials: {
    facebook: "https://facebook.com/",
    youtube: "https://youtube.com/",
    twitter: "https://x.com/",
    instagram: "https://instagram.com/",
  },
};

export type Site = typeof site;
