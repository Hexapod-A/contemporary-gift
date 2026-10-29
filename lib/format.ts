// Prices show in Naira with kobo, exactly like the old site (e.g. \u20a68,000.00).
export const naira = (amount: number) =>
  "\u20a6" + amount.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const toKobo = (amount: number) => Math.round(amount * 100);
