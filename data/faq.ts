// John's FAQ entries, word for word. Used by the /faq page and the chat bubble.
// These are the defaults. Once the admin panel (Content & FAQs) saves a list, that list is used instead.

export type Faq = { q: string; a: string };

export const faqs: Faq[] = [
  { q: "WHERE DO YOUR PRODUCTS COME FROM?", a: "We import a wide range of grocery products from trusted brands and suppliers in the United States and United Kingdom. Our selection includes beverages, snacks, cereals, dairy products, confectionery, pantry essentials, and other popular international grocery items." },
  { q: "ARE YOUR PRODUCTS AUTHENTIC?", a: "Yes. We are committed to providing genuine and authentic products sourced from trusted international brands and suppliers. We carefully select the products we bring into Nigeria to ensure our customers have access to quality imported groceries." },
  { q: "DO YOU SELL PRODUCTS AT RETAIL?", a: "Yes. We sell our products directly to customers at retail. Whether you need a few items for your home or want to stock up on your favorite imported groceries, you can shop from our available selection." },
  { q: "WHAT TYPES OF PRODUCTS DO YOU SELL?", a: "We offer a variety of imported grocery products, including drinks and beverages, snacks, cereals, dairy products, chocolates and confectionery, juices, pantry essentials, and other specialty grocery items. Our product range is regularly updated as new products arrive." },
  { q: "CAN I CHECK IF A PRODUCT IS AVAILABLE BEFORE VISITING?", a: "Yes. If you are looking for a particular product, you can contact us to confirm its availability before visiting our store. Since some imported products may sell out quickly, we recommend checking with us for the latest stock information." },
  { q: "DO YOU OFFER DELIVERY?", a: "We may offer delivery depending on your location and the type of order. Please contact our team with your location and order details so we can provide you with the available delivery options." },
  { q: "HOW OFTEN DO YOU RESTOCK PRODUCTS?", a: "We regularly receive new shipments from our suppliers in the US and UK. Restocking depends on product availability, demand, and incoming shipments. Follow our updates or contact us to find out when your favorite products are back in stock." },
  { q: "HOW CAN I CONTACT YOU?", a: "You can contact us through our phone, WhatsApp, email, or social media channels. Our team will be happy to assist you with product enquiries, availability, orders, and other questions." },
];
