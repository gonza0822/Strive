import { categoryContent } from "@/lib/content/categories";
import { connectMongo } from "@/lib/db/mongodb";
import { Category } from "@/lib/db/models/Category";

export interface SystemCategory {
  id: string;
  name: string;
  slug: string;
}

/** Inserts missing system categories and refreshes their names and order. */
async function ensureSystemCategories(): Promise<void> {
  await Promise.all(
    categoryContent.system.map((item, index) =>
      Category.updateOne(
        { kind: "system", slug: item.slug },
        {
          $set: { name: item.name, sortOrder: index, ownerId: null },
          $setOnInsert: { kind: "system", slug: item.slug },
        },
        { upsert: true },
      ),
    ),
  );
}

/** Returns system categories in display order, creating them on first read. */
export async function listSystemCategories(): Promise<SystemCategory[]> {
  await connectMongo();
  await ensureSystemCategories();

  const categories = await Category.find({ kind: "system" })
    .sort({ sortOrder: 1, name: 1 })
    .select({ name: 1, slug: 1 })
    .lean();

  return categories.map((category) => ({
    id: String(category._id),
    name: category.name,
    slug: category.slug,
  }));
}
