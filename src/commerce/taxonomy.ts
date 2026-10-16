// Store taxonomy: department → category → subcategory, all served by one catch-all route, /category/[...slug].
// Kept free of server-only imports so the Departments drawer can use it on the client.

export type Category = { slug: string; name: string; subcategories?: Category[] };
export type Department = { slug: string; name: string; featured?: boolean; categories: Category[] };

const list = (entries: string) =>
  entries.split("|").map((entry) => {
    const [slug, name] = entry.split(":");
    return { slug, name };
  });

export const departments: Department[] = [
  {
    slug: "electronics",
    name: "Electronics",
    featured: true,
    categories: [
      {
        slug: "audio",
        name: "Audio",
        subcategories: list("headphones:Headphones|speakers:Speakers|turntables:Turntables|amplifiers:Amplifiers"),
      },
      {
        slug: "computers",
        name: "Computers",
        subcategories: list("laptops:Laptops|monitors:Monitors|accessories:Accessories"),
      },
      { slug: "phones", name: "Phones", subcategories: list("smartphones:Smartphones|cases:Cases|chargers:Chargers") },
      { slug: "cameras", name: "Cameras" },
      { slug: "wearables", name: "Wearables" },
      { slug: "gaming", name: "Gaming" },
    ],
  },
  {
    slug: "home",
    name: "Home",
    featured: true,
    categories: list("kitchen:Kitchen|furniture:Furniture|bedding:Bedding|lighting:Lighting|storage:Storage"),
  },
  {
    slug: "apparel",
    name: "Apparel",
    featured: true,
    categories: list("women:Women|men:Men|kids:Kids|shoes:Shoes|accessories:Accessories"),
  },
  {
    slug: "beauty",
    name: "Beauty",
    featured: true,
    categories: list("skincare:Skincare|makeup:Makeup|haircare:Haircare|fragrance:Fragrance"),
  },
  {
    slug: "sports",
    name: "Sports",
    featured: true,
    categories: list("fitness:Fitness|running:Running|cycling:Cycling|outdoor:Outdoor"),
  },
  {
    slug: "grocery",
    name: "Grocery",
    featured: true,
    categories: list("pantry:Pantry|snacks:Snacks|beverages:Beverages|breakfast:Breakfast"),
  },
  {
    slug: "toys",
    name: "Toys",
    categories: list("building-sets:Building sets|puzzles:Puzzles|outdoor-play:Outdoor play|plush:Plush"),
  },
  {
    slug: "books",
    name: "Books",
    categories: list("fiction:Fiction|non-fiction:Non-fiction|childrens:Children's|cookbooks:Cookbooks"),
  },
  {
    slug: "garden",
    name: "Garden",
    categories: list("tools:Tools|plants:Plants & seeds|outdoor-furniture:Outdoor furniture|watering:Watering"),
  },
  { slug: "pets", name: "Pets", categories: list("dogs:Dogs|cats:Cats|aquatics:Aquatics") },
  {
    slug: "health",
    name: "Health",
    categories: list("vitamins:Vitamins|personal-care:Personal care|first-aid:First aid"),
  },
  {
    slug: "office",
    name: "Office",
    categories: list("stationery:Stationery|desk:Desk accessories|printers:Printers & ink"),
  },
];

export const featuredDepartments = departments.filter((department) => department.featured);

export const categoryHref = (...slugs: string[]) => `/category/${slugs.join("/")}`;

export type TrailNode = { label: string; href: string };

export type ResolvedTaxonomy = {
  department: Department;
  category?: Category;
  subcategory?: Category;
  /** Department → category → subcategory, ready to feed to <Breadcrumbs parents>. */
  trail: TrailNode[];
};

/** Resolves a /category/[...slug] path. Returns undefined for unknown slugs or paths deeper than three levels. */
export function resolveTaxonomy(slugs: string[]): ResolvedTaxonomy | undefined {
  const [departmentSlug, categorySlug, subcategorySlug, ...rest] = slugs;
  if (rest.length > 0) return undefined;

  const department = departments.find((d) => d.slug === departmentSlug);
  if (!department) return undefined;
  const trail: TrailNode[] = [{ label: department.name, href: categoryHref(department.slug) }];
  if (!categorySlug) return { department, trail };

  const category = department.categories.find((c) => c.slug === categorySlug);
  if (!category) return undefined;
  trail.push({ label: category.name, href: categoryHref(department.slug, category.slug) });
  if (!subcategorySlug) return { department, category, trail };

  const subcategory = category.subcategories?.find((s) => s.slug === subcategorySlug);
  if (!subcategory) return undefined;
  trail.push({ label: subcategory.name, href: categoryHref(department.slug, category.slug, subcategory.slug) });
  return { department, category, subcategory, trail };
}
