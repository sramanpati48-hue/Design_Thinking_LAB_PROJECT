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
                className="group/cat flex h-full flex-col gap-1.5 px-3 py-3 transition-colors hover:bg-paper-sunk"
              >
                <Icon
                  className="size-4 text-ink-faint transition-[color,transform] duration-200 group-hover/cat:-translate-y-0.5 group-hover/cat:text-marigold"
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
