/** @type {import('next').NextConfig} */
// STATIC_EXPORT=1 (set by `npm run build:static`) builds a plain static site in /out
// using the demo products. Without it, Next runs normally with the Paystack API route.
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig = {
  ...(isStatic ? { output: "export", trailingSlash: true } : {}),
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
