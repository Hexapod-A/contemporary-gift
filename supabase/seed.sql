-- Product catalogue (same items as data/products.ts). Run after schema.sql.
-- Clears the old demo rows first so a re-run leaves exactly these products.
delete from public.products where slug not in ('ribena-blackcurrant-1-5l', 'samyang-original-buldak-cup-70g', 'nongshim-shin-ramyun-cup-68g', 'walkers-seriously-salt-vinegar-25g', 'walkers-supreme-prawn-cocktail-25g', 'walkers-glorious-cheese-onion-25g', 'maryland-minis-choc-chip-19-8g');
delete from public.categories where slug not in ('fruits-vegetables', 'dairy-products', 'package-foods', 'beverage', 'health-wellness') and slug not in (select category_slug from public.products);

insert into public.categories (slug, name) values
  ('fruits-vegetables', 'Fruits & Vegetables'),
  ('dairy-products', 'Dairy Products'),
  ('package-foods', 'Package Foods'),
  ('beverage', 'Beverage'),
  ('health-wellness', 'Health & Wellness')
on conflict (slug) do update set name = excluded.name;

insert into public.products (slug, name, category_slug, price, old_price, image, rating, description, tags, stock, low_stock_threshold) values
  ('ribena-blackcurrant-1-5l', 'Ribena Blackcurrant 1.5L', 'beverage', 8000, null, '/images/products/ribena-blackcurrant-1-5l.jpg', 5, 'Ribena Blackcurrant squash, 1.5L bottle. Dilute with water to taste. Imported from the UK.', '{featured,new}', 24, 5),
  ('samyang-original-buldak-cup-70g', 'Samyang Original Buldak Spicy Ramen Hot Chicken Flavor Cup 70G', 'package-foods', 2916.67, null, '/images/products/samyang-original-buldak-cup-70g.jpg', 5, 'Samyang Buldak hot chicken flavour ramen in a 70g cup. Add hot water, wait, drain and stir in the sauce.', '{featured,new}', 40, 5),
  ('nongshim-shin-ramyun-cup-68g', 'Nongshim Shin Ramyun Cup 68G', 'package-foods', 2833.33, null, '/images/products/nongshim-shin-ramyun-cup-68g.jpg', 5, 'Nongshim Shin Ramyun spicy noodle soup in a 68g cup. Ready in 3 minutes with hot water.', '{featured,new}', 40, 5),
  ('walkers-seriously-salt-vinegar-25g', 'Walkers Seriously Salt & Vinegar 25G', 'package-foods', 916.67, null, '/images/products/walkers-seriously-salt-vinegar-25g.jpg', 5, 'Walkers Seriously Salt & Vinegar crisps, 25g bag. A UK favourite.', '{special,bestseller,toprated}', 60, 5),
  ('walkers-supreme-prawn-cocktail-25g', 'Walkers Supreme Prawn Cocktail 25G', 'package-foods', 916.67, null, '/images/products/walkers-supreme-prawn-cocktail-25g.jpg', 5, 'Walkers Supreme Prawn Cocktail crisps, 25g bag. A UK favourite.', '{bestseller,toprated,special}', 60, 5),
  ('walkers-glorious-cheese-onion-25g', 'Walkers Glorious Cheese & Onion 25G', 'package-foods', 916.67, null, '/images/products/walkers-glorious-cheese-onion-25g.jpg', 5, 'Walkers Glorious Cheese & Onion crisps, 25g bag. A UK favourite.', '{bestseller,toprated,special}', 60, 5),
  ('maryland-minis-choc-chip-19-8g', 'Maryland Minis Choc Chip 19.8G', 'package-foods', 658.33, null, '/images/products/maryland-minis-choc-chip-19-8g.jpg', 5, 'Maryland Minis Choc Chip cookies, 19.8g snack bag. Crunchy mini cookies with chocolate chips.', '{bestseller,toprated,special}', 60, 5)
on conflict (slug) do update set name = excluded.name, category_slug = excluded.category_slug, price = excluded.price, image = excluded.image, description = excluded.description, tags = excluded.tags, stock = excluded.stock, low_stock_threshold = excluded.low_stock_threshold;
