import { resolveTaxonomy, type ResolvedTaxonomy } from "./taxonomy.js";

export type Colour = { name: string; hex: string };

export type Product = {
  id: string;
  name: string;
  brand: string;
  price: number;
  /** Original price when the product is on sale. */
  compareAt?: number;
  rating: number;
  reviews: number;
  /** Taxonomy slugs: [department, category, subcategory?]. */
  path: string[];
  colours?: Colour[];
};

const BLACK: Colour = { name: "Matte black", hex: "#171717" };
const SAND: Colour = { name: "Sand", hex: "#c9c5bd" };
const SLATE: Colour = { name: "Slate", hex: "#5c6470" };
const TONAL = [BLACK, SAND, SLATE];

// [path, name, brand, price, compareAt (0 = not on sale), rating, reviews, colours?]
type Row = [string, string, string, number, number, number, number, Colour[]?];

// Mock catalog. Row order sets product ids, so /products/1 is the Studio Over-Ear Monitor used throughout the spec.
const rows: Row[] = [
  ["electronics/audio/headphones", "Studio Over-Ear Monitor, matte black", "Aurelis Audio", 248, 299, 4.4, 1284, TONAL],
  [
    "electronics/audio/headphones",
    "Everyday Wireless Earbuds, 2nd gen",
    "Aurelis Audio",
    89,
    0,
    4.8,
    6041,
    [BLACK, SAND],
  ],
  ["electronics/audio/headphones", "Open-Back Reference Headphone", "Harlow", 459, 0, 4.3, 402],
  ["electronics/audio/headphones", "Noise-Cancelling Travel Set", "Northwind", 312, 0, 4.4, 917, [BLACK, SLATE]],
  ["electronics/audio/headphones", "Compact On-Ear, four colourways", "Harlow", 129, 0, 4.2, 233, TONAL],
  ["electronics/audio/headphones", "Sport Clip Earphone, sweatproof", "Northwind", 64, 0, 4.1, 1760, [SLATE, BLACK]],
  ["electronics/audio/headphones", "Wired Studio Headphone, coiled cable", "Aurelis Audio", 179, 0, 4.7, 508],
  ["electronics/audio/headphones", "Bone-Conduction Runner, open ear", "Stride Labs", 142, 0, 3.4, 96],
  ["electronics/audio/speakers", "Bookshelf Speaker Pair", "Harlow", 389, 449, 4.6, 318, [BLACK, SAND]],
  ["electronics/audio/speakers", "Portable Waterproof Speaker", "Northwind", 99, 0, 4.5, 2240, TONAL],
  ["electronics/audio/speakers", "Smart Speaker Mini", "Lumen", 49, 69, 4.2, 3105, [BLACK, SAND]],
  ["electronics/audio/turntables", "Belt-Drive Turntable, walnut", "Harlow", 329, 0, 4.5, 187],
  ["electronics/audio/amplifiers", "Integrated Stereo Amplifier", "Aurelis Audio", 599, 0, 4.7, 88],
  ["electronics/audio/amplifiers", "Desktop Headphone Amp & DAC", "Aurelis Audio", 169, 0, 4.6, 264],
  ["electronics/computers/accessories", "Braided USB-C Cable, 2 m", "Lumen", 18, 0, 4.6, 5120],
  ["electronics/computers/laptops", "14-inch Ultralight Laptop", "Vertex", 1149, 1299, 4.5, 642, [SLATE, SAND]],
  ["electronics/computers/monitors", "27-inch 4K Monitor", "Vertex", 379, 0, 4.4, 1033],
  ["electronics/phones/smartphones", "Pixelline 8 Smartphone, 128 GB", "Pixelline", 699, 0, 4.5, 2871, TONAL],
  ["electronics/phones/cases", "Clear MagSafe Case", "Lumen", 29, 0, 4.3, 4410],
  ["electronics/phones/chargers", "65 W GaN Wall Charger", "Lumen", 45, 0, 4.7, 3988],
  ["electronics/cameras", "Compact Mirrorless Camera Body", "Optika", 899, 0, 4.6, 356],
  ["electronics/cameras", "35 mm f/1.8 Prime Lens", "Optika", 449, 0, 4.8, 212],
  ["electronics/wearables", "Everyday Smartwatch, 41 mm", "Pixelline", 249, 279, 4.3, 1590, TONAL],
  ["electronics/wearables", "Slim Fitness Band", "Stride Labs", 59, 0, 4.1, 2230, [BLACK, SLATE]],
  ["electronics/gaming", "Wireless Game Controller", "Vertex", 59, 0, 4.6, 3120, [BLACK, SAND]],
  ["electronics/gaming", "Handheld Game Console", "Vertex", 349, 0, 4.7, 890],
  ["home/kitchen", "Cast Iron Skillet, 26 cm", "Ferro & Co", 54, 0, 4.7, 2210],
  ["home/kitchen", "Pour-Over Coffee Kettle", "Ferro & Co", 69, 0, 4.5, 804, [BLACK, SAND]],
  ["home/furniture", "Oak Side Table", "Hearth", 189, 0, 4.4, 156],
  ["home/bedding", "Stonewashed Linen Duvet Cover", "Hearth", 139, 169, 4.6, 612, [SAND, SLATE]],
  ["home/lighting", "Ceramic Table Lamp", "Lumen", 79, 0, 4.3, 298, [SAND, BLACK]],
  ["home/storage", "Stackable Pantry Bins, set of 4", "Hearth", 34, 0, 4.5, 1120],
  ["apparel/women", "Relaxed Cotton Shirt", "Fieldnote", 49, 0, 4.3, 530, [SAND, SLATE]],
  ["apparel/men", "Merino Crew Sweater", "Fieldnote", 89, 110, 4.6, 745, TONAL],
  ["apparel/kids", "Kids' Rain Jacket", "Fieldnote", 45, 0, 4.5, 312, [SLATE, SAND]],
  ["apparel/shoes", "Everyday Canvas Sneaker", "Stride Labs", 65, 0, 4.4, 2980, TONAL],
  ["apparel/accessories", "Leather Card Wallet", "Fieldnote", 39, 0, 4.7, 870, [BLACK, SAND]],
  ["beauty/skincare", "Daily Mineral Sunscreen SPF 50", "Solace", 24, 0, 4.6, 5230],
  ["beauty/skincare", "Hydrating Night Cream", "Solace", 38, 0, 4.4, 910],
  ["beauty/makeup", "Tinted Lip Balm Trio", "Solace", 18, 0, 4.2, 1440],
  ["beauty/haircare", "Repair Shampoo, 500 ml", "Solace", 16, 0, 4.3, 2010],
  ["beauty/fragrance", "Cedar & Fig Eau de Parfum", "Maison Verre", 72, 0, 4.5, 380],
  ["sports/fitness", "Adjustable Dumbbell Pair", "Stride Labs", 229, 0, 4.6, 690],
  ["sports/fitness", "Non-Slip Yoga Mat", "Stride Labs", 42, 0, 4.7, 3310, [SLATE, SAND]],
  ["sports/running", "Lightweight Running Shoe", "Stride Labs", 119, 140, 4.5, 1870, TONAL],
  ["sports/cycling", "LED Bike Light Set", "Northwind", 35, 0, 4.4, 1200],
  ["sports/outdoor", "2-Person Trekking Tent", "Northwind", 219, 0, 4.6, 410],
  ["grocery/pantry", "Extra Virgin Olive Oil, 1 L", "Ferro & Co", 19, 0, 4.8, 2650],
  ["grocery/snacks", "Sea Salt Almonds, 500 g", "Harvest Row", 12, 0, 4.6, 3400],
  ["grocery/beverages", "Single-Origin Coffee Beans, 1 kg", "Harvest Row", 29, 0, 4.7, 1980],
  ["grocery/breakfast", "Toasted Oat Granola", "Harvest Row", 8, 0, 4.5, 1210],
  ["toys/building-sets", "Modular City Building Set", "Kitebox", 79, 0, 4.8, 920],
  ["toys/puzzles", "1,000-Piece Map Puzzle", "Kitebox", 22, 0, 4.5, 610],
  ["toys/outdoor-play", "Foam Rocket Launcher", "Kitebox", 25, 0, 4.3, 480],
  ["toys/plush", "Sleepy Fox Plush", "Kitebox", 19, 0, 4.9, 1330],
  ["books/fiction", "The Lighthouse Year", "Paperlane", 16, 0, 4.4, 2300],
  ["books/non-fiction", "A Short History of Maps", "Paperlane", 24, 0, 4.6, 870],
  ["books/childrens", "Goodnight, Harbour", "Paperlane", 12, 0, 4.8, 1540],
  ["books/cookbooks", "Weeknight Vegetables", "Paperlane", 29, 0, 4.7, 690],
  ["garden/tools", "Stainless Hand Trowel", "Greenway", 18, 0, 4.5, 760],
  ["garden/plants", "Herb Seed Starter Kit", "Greenway", 24, 0, 4.3, 540],
  ["garden/outdoor-furniture", "Folding Acacia Bistro Set", "Greenway", 199, 0, 4.4, 230],
  ["garden/watering", "Expandable Garden Hose, 30 m", "Greenway", 44, 0, 4.1, 1310],
  ["pets/dogs", "Orthopedic Dog Bed, large", "Pawsome", 89, 0, 4.7, 1640, [SLATE, SAND]],
  ["pets/cats", "Scratching Post Tower", "Pawsome", 59, 0, 4.5, 980],
  ["pets/aquatics", "LED Aquarium Starter Kit", "Pawsome", 119, 0, 4.2, 210],
  ["health/vitamins", "Daily Multivitamin, 90 tablets", "Solace", 19, 0, 4.5, 2760],
  ["health/personal-care", "Sonic Electric Toothbrush", "Lumen", 69, 89, 4.6, 3120, [BLACK, SAND]],
  ["health/first-aid", "Family First Aid Kit", "Solace", 29, 0, 4.8, 640],
  ["office/stationery", "Dot-Grid Notebook, A5", "Paperlane", 14, 0, 4.7, 2890, TONAL],
  ["office/desk", "Walnut Monitor Stand", "Hearth", 79, 0, 4.5, 430],
  ["office/printers", "Compact Wireless Printer", "Vertex", 149, 0, 4.0, 520],
];

export const products: Product[] = rows.map(([path, name, brand, price, compareAt, rating, reviews, colours], i) => ({
  id: String(i + 1),
  name,
  brand,
  price,
  compareAt: compareAt || undefined,
  rating,
  reviews,
  path: path.split("/"),
  colours,
}));

export const getProduct = (id: string) => products.find((product) => product.id === id);

/**
 * The department a storefront path belongs to, for the header's department row: a category page's first slug, or the
 * department of the product on a product page. Undefined anywhere else.
 */
export function departmentOfPath(pathname: string): string | undefined {
  const [, section, first] = pathname.split("/");
  if (section === "category") return first || undefined;
  if (section !== "products" || !first) return undefined;
  try {
    return getProduct(decodeURIComponent(first))?.path[0];
  } catch {
    return undefined; // malformed percent-encoding
  }
}

/** Every product under a taxonomy node, e.g. ["electronics", "audio"]. */
export const productsUnder = (slugs: string[]) =>
  products.filter((product) => slugs.every((slug, i) => product.path[i] === slug));

/** Breadcrumbs follow taxonomy, not history: the same trail whether the shopper came from search or browse. */
export const productTaxonomy = (product: Product) => resolveTaxonomy(product.path) as ResolvedTaxonomy;

/** "Studio Over-Ear Monitor, matte black" → "Studio Over-Ear Monitor" */
export const shortName = (product: Product) => product.name.split(",")[0];

export const discountPercent = (product: Product) =>
  product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;

export const deals = products.filter((product) => product.compareAt);
