type P = { className?: string };
const base = (className?: string) => ({ className: className ?? "h-5 w-5", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, viewBox: "0 0 24 24", "aria-hidden": true });

export const MenuIcon = ({ className }: P) => (<svg {...base(className)}><path d="M3 6h18M3 12h18M3 18h18" /></svg>);
export const CloseIcon = ({ className }: P) => (<svg {...base(className)}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const SearchIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>);
export const CartIcon = ({ className }: P) => (<svg {...base(className)}><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" /><circle cx="10" cy="20" r="1.3" /><circle cx="17" cy="20" r="1.3" /></svg>);
export const UserIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>);
export const HeartIcon = ({ className }: P) => (<svg {...base(className)}><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5c-2.2 4.6-9.2 9-9.2 9z" /></svg>);
export const ShopIcon = ({ className }: P) => (<svg {...base(className)}><path d="M4 9h16l-1 11H5L4 9z" /><path d="M8 9V7a4 4 0 0 1 8 0v2" /></svg>);
export const PhoneIcon = ({ className }: P) => (<svg {...base(className)}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>);
export const HeadsetIcon = ({ className }: P) => (<svg {...base(className)}><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="13" width="4" height="6" rx="1.5" /><rect x="17" y="13" width="4" height="6" rx="1.5" /><path d="M19 19c0 1.5-2 2.5-5 2.5" /></svg>);
export const MailIcon = ({ className }: P) => (<svg {...base(className)}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>);
export const PinIcon = ({ className }: P) => (<svg {...base(className)}><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></svg>);
export const ClockIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>);
export const ChevronRight = ({ className }: P) => (<svg {...base(className ?? "h-4 w-4")}><path d="M9 6l6 6-6 6" /></svg>);
export const ChevronUp = ({ className }: P) => (<svg {...base(className)}><path d="M6 15l6-6 6 6" /></svg>);
export const FilterIcon = ({ className }: P) => (<svg {...base(className)}><path d="M4 6h16M7 12h10M10 18h4" /></svg>);
export const TrashIcon = ({ className }: P) => (<svg {...base(className)}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>);
export const GiftIcon = ({ className }: P) => (<svg {...base(className)}><rect x="3" y="8" width="18" height="5" rx="1" /><path d="M5 13v8h14v-8M12 8v13M12 8S10.5 3 8 4s0 4 4 4zm0 0s1.5-5 4-4 0 4-4 4z" /></svg>);
export const TruckIcon = ({ className }: P) => (<svg {...base(className)}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></svg>);
export const RibbonIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="9" r="5" /><path d="M9 13.5L7 21l5-3 5 3-2-7.5" /></svg>);
export const FlowerIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="9" r="2.2" /><path d="M12 6.8a2.6 2.6 0 1 1 0-.1M14.2 9a2.6 2.6 0 1 1 .1 0M12 11.2a2.6 2.6 0 1 1 0 .1M9.8 9a2.6 2.6 0 1 1-.1 0M12 11v10M12 17c-2 0-3.5-1-4-3M12 18c2 0 3.5-1 4-3" /></svg>);
export const SparkIcon = ({ className }: P) => (<svg {...base(className)}><path d="M12 3l2 5.5L19.5 10 14 12l-2 6-2-6-5.5-2L10 8.5z" /></svg>);
export const ShieldIcon = ({ className }: P) => (<svg {...base(className)}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>);
export const LeafIcon = ({ className }: P) => (<svg {...base(className)}><path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l8-8" /></svg>);
export const Star = ({ filled, className }: { filled: boolean; className?: string }) => (
  <svg viewBox="0 0 20 20" className={className ?? "h-3.5 w-3.5"} aria-hidden fill={filled ? "#f5b301" : "#dcdcdc"}><path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z" /></svg>
);
export const FacebookIcon = ({ className }: P) => (<svg viewBox="0 0 24 24" className={className ?? "h-4 w-4"} fill="currentColor" aria-hidden><path d="M14 8V6.5c0-.8.2-1.3 1.4-1.3H17V2.2C16.6 2.1 15.6 2 14.5 2 12 2 10.5 3.5 10.5 6.2V8H8v3.3h2.5V22H14V11.3h2.6L17 8z" /></svg>);
export const InstagramIcon = ({ className }: P) => (<svg {...base(className ?? "h-4 w-4")}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></svg>);
export const XIcon = ({ className }: P) => (<svg viewBox="0 0 24 24" className={className ?? "h-4 w-4"} fill="currentColor" aria-hidden><path d="M17.8 3h3l-6.6 7.6L22 21h-6.1l-4.8-6.2L5.6 21h-3l7.1-8.1L2.2 3h6.2l4.3 5.7zm-1 16.2h1.7L7.3 4.7H5.5z" /></svg>);
export const TiktokIcon = ({ className }: P) => (<svg viewBox="0 0 24 24" className={className ?? "h-4 w-4"} fill="currentColor" aria-hidden><path d="M16.5 3c.3 2.3 1.7 3.9 4 4.1v3.1c-1.5.1-2.8-.4-4-1.2v6.2c0 3.8-3.3 6.3-6.8 5.6-4.5-.9-5.8-6.9-2-9.6 1.1-.8 2.5-1.1 3.9-.9v3.3c-.6-.2-1.3-.2-1.9.1-1.4.6-1.6 2.7-.3 3.5 1.2.8 3.2.1 3.2-1.9V3z" /></svg>);
export const YoutubeIcon = ({ className }: P) => (<svg viewBox="0 0 24 24" className={className ?? "h-4 w-4"} fill="currentColor" aria-hidden><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.75 15.02V8.98L15.5 12z" /></svg>);
export const TwitterIcon = ({ className }: P) => (<svg viewBox="0 0 24 24" className={className ?? "h-4 w-4"} fill="currentColor" aria-hidden><path d="M23 5.1a9 9 0 0 1-2.6.7 4.5 4.5 0 0 0 2-2.5 9 9 0 0 1-2.9 1.1 4.5 4.5 0 0 0-7.7 4.1A12.8 12.8 0 0 1 2.5 3.8a4.5 4.5 0 0 0 1.4 6 4.5 4.5 0 0 1-2-.6v.1a4.5 4.5 0 0 0 3.6 4.4 4.5 4.5 0 0 1-2 .1 4.5 4.5 0 0 0 4.2 3.1A9 9 0 0 1 1 18.7a12.8 12.8 0 0 0 6.9 2c8.3 0 12.8-6.9 12.8-12.8v-.6A9 9 0 0 0 23 5.1z" /></svg>);
