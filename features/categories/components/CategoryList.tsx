import { categoryContent } from "@/lib/content/categories";
import type { SystemCategory } from "@/lib/services/categoryService";

interface CategoryListProps {
  categories: SystemCategory[];
}

/** Read-only system categories, ready to pick when an objective is created. */
export function CategoryList({ categories }: CategoryListProps) {
  return (
    <section className="rounded-lg border border-border bg-surface px-5 py-6 sm:px-8">
      <h2 className="text-lg font-semibold tracking-tight text-ink">
        {categoryContent.heading}
      </h2>
      <p className="mt-2 max-w-prose text-sm leading-6 text-muted">
        {categoryContent.lead}
      </p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {categories.map((category) => (
          <li
            key={category.id}
            className="rounded-md border border-border bg-wash px-3 py-1.5 text-sm font-medium text-ink"
          >
            {category.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
