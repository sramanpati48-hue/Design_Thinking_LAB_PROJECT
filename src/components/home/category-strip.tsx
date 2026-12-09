import Link from "next/link";
import {
  Backpack,
  BookOpen,
  Calculator,
  Cpu,
  Dumbbell,
  FlaskConical,
  Lamp,
  type LucideIcon,
  Pencil,
  Tag,
} from "lucide-react";

import { StaggerItem, StaggerList } from "@/components/motion/reveal";

/* The seed stores a Lucide icon name per category, so a category needs no
   image asset. Resolved through a map rather than a dynamic import, which
   would pull the whole icon set into the bundle. */
const ICONS: Record<string, LucideIcon> = {
  "book-open": BookOpen,
  calculator: Calculator,
  cpu: Cpu,
  "flask-conical": FlaskConical,
  pencil: Pencil,
  lamp: Lamp,
  backpack: Backpack,
  dumbbell: Dumbbell,
};

/**
 * Hairline dividers come from a 1px grid gap over a rule-coloured background,
 * so they land correctly at every breakpoint without per-cell border classes
 * that have to know their own index. The eight top-level categories divide
 * evenly into all three column counts, so no gap is ever left showing.
 */
export function CategoryStrip({
  categories,
}: {
  categories: { name: string; slug: string; icon: string | null; count: number }[];
}) {
  return (
    <nav aria-label="Categories" className="border-y border-rule bg-rule">
      <StaggerList className="grid grid-cols-2 gap-px sm:grid-cols-4 xl:grid-cols-8">
        {categories.map((category) => {
          const Icon = (category.icon && ICONS[category.icon]) || Tag;
          return (
            <StaggerItem key={category.slug} className="bg-paper-raised">
              <Link
                href={`/browse?category=${category.slug}`}
                /* `data-cat` puts this category's hue into scope as --cat, so
                   the icon, the hover wash and the top edge all come from one
                   token. The strip is where the eight-colour system is most
                   legible: eight tiles side by side, each its own hue. */
                data-cat={category.slug}
                className="group/cat relative flex h-full flex-col gap-1.5 px-3 py-3 transition-colors duration-200 hover:bg-[var(--cat-wash)]"
              >
                {/* Sits above the tile, grows out of nothing on hover. */}
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-[3px] origin-left scale-x-0 bg-[var(--cat)] transition-transform duration-300 ease-out group-hover/cat:scale-x-100"
                />
                <Icon
                  className="size-4 text-[var(--cat)] transition-transform duration-200 group-hover/cat:-translate-y-0.5"
                  aria-hidden
                />
                <span className="text-sm font-medium leading-tight text-ink">{category.name}</span>
                <span className="mt-auto pt-1 text-label text-ink-faint" data-numeric>
                  {category.count === 0
                    ? "Nothing yet"
                    : `${category.count} ${category.count === 1 ? "listing" : "listings"}`}
                </span>
              </Link>
            </StaggerItem>
          );
        })}
      </StaggerList>
    </nav>
  );
}
