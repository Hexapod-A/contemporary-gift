import { Star } from "./Icons";

export default function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={`inline-flex gap-0.5 ${className ?? ""}`} aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} filled={i <= rating} />)}
    </span>
  );
}
