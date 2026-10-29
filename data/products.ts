// Product data. This is what the site shows when Supabase is not connected.
// supabase/seed.sql holds the same items, so the database starts identical.
// Names and prices are copied from the old Contemporary Gift homepage.
// To change a product: edit it here (and in seed.sql if you use Supabase).

export type Category = { slug: string; name: string };

export type Product = {
  id: number;
  slug: string;
  name: string;
  category: string; // category slug
  price: number; // in Naira
  oldPrice?: number | null;
  image: string;
  rating: number;
  description: string;
  tags: string[]; // featured | new | bestseller | toprated | special
  stock: number; // units in stock (Supabase: products.stock)
  lowStockThreshold?: number; // "Only X left" shows at or below this (default 5)
};

// Same category list as the old site's footer.
export const categories: Category[] = [
  { slug: "fruits-vegetables", name: "Fruits & Vegetables" },
  { slug: "dairy-products", name: "Dairy Products" },
  { slug: "package-foods", name: "Package Foods" },
  { slug: "beverage", name: "Beverage" },
  { slug: "health-wellness", name: "Health & Wellness" },
];

export const products: Product[] = [
  {
    id: 1,
    slug: "ribena-blackcurrant-1-5l",
    name: "Ribena Blackcurrant 1.5L",
    category: "beverage",
    price: 8000,
    oldPrice: null,
    image: "/images/products/ribena-blackcurrant-1-5l.jpg",
    rating: 5,
    description: "Ribena Blackcurrant squash, 1.5L bottle. Dilute with water to taste. Imported from the UK.",
    tags: ["featured", "new"],
    stock: 24,
  },
  {
    id: 2,
    slug: "samyang-original-buldak-cup-70g",
    name: "Samyang Original Buldak Spicy Ramen Hot Chicken Flavor Cup 70G",
    category: "package-foods",
    price: 2916.67,
    oldPrice: null,
    image: "/images/products/samyang-original-buldak-cup-70g.jpg",
    rating: 5,
    description: "Samyang Buldak hot chicken flavour ramen in a 70g cup. Add hot water, wait, drain and stir in the sauce.",
    tags: ["featured", "new"],
    stock: 40,
  },
  {
    id: 3,
    slug: "nongshim-shin-ramyun-cup-68g",
    name: "Nongshim Shin Ramyun Cup 68G",
    category: "package-foods",
    price: 2833.33,
    oldPrice: null,
    image: "/images/products/nongshim-shin-ramyun-cup-68g.jpg",
    rating: 5,
    description: "Nongshim Shin Ramyun spicy noodle soup in a 68g cup. Ready in 3 minutes with hot water.",
    tags: ["featured", "new"],
    stock: 40,
  },
  {
    id: 4,
    slug: "walkers-seriously-salt-vinegar-25g",
    name: "Walkers Seriously Salt & Vinegar 25G",
    category: "package-foods",
    price: 916.67,
    oldPrice: null,
    image: "/images/products/walkers-seriously-salt-vinegar-25g.jpg",
    rating: 5,
    description: "Walkers Seriously Salt & Vinegar crisps, 25g bag. A UK favourite.",
    tags: ["special", "bestseller", "toprated"],
    stock: 60,
  },
  {
    id: 5,
    slug: "walkers-supreme-prawn-cocktail-25g",
    name: "Walkers Supreme Prawn Cocktail 25G",
    category: "package-foods",
    price: 916.67,
    oldPrice: null,
    image: "/images/products/walkers-supreme-prawn-cocktail-25g.jpg",
    rating: 5,
    description: "Walkers Supreme Prawn Cocktail crisps, 25g bag. A UK favourite.",
    tags: ["bestseller", "toprated", "special"],
    stock: 60,
  },
  {
    id: 6,
    slug: "walkers-glorious-cheese-onion-25g",
    name: "Walkers Glorious Cheese & Onion 25G",
    category: "package-foods",
    price: 916.67,
    oldPrice: null,
    image: "/images/products/walkers-glorious-cheese-onion-25g.jpg",
    rating: 5,
    description: "Walkers Glorious Cheese & Onion crisps, 25g bag. A UK favourite.",
    tags: ["bestseller", "toprated", "special"],
    stock: 60,
  },
  {
    id: 7,
    slug: "maryland-minis-choc-chip-19-8g",
    name: "Maryland Minis Choc Chip 19.8G",
    category: "package-foods",
    price: 658.33,
    oldPrice: null,
    image: "/images/products/maryland-minis-choc-chip-19-8g.jpg",
    rating: 5,
    description: "Maryland Minis Choc Chip cookies, 19.8g snack bag. Crunchy mini cookies with chocolate chips.",
    tags: ["bestseller", "toprated", "special"],
    stock: 60,
  },
];
