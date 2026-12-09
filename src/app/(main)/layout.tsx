import { ScrollProgress } from "@/components/motion/scroll-progress";
import { StickyHeader } from "@/components/motion/sticky-header";
import { SheetFrame } from "@/components/layout/sheet-frame";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteClickSpark } from "@/components/layout/click-spark";
import { DemoBanner } from "@/components/layout/demo-banner";

/**
 * Everything a signed-in or browsing student sees sits on one sheet laid on
 * the vellum page. Auth screens live outside this group — they get a narrower
 * frame of their own.
 */
export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <SiteClickSpark>
    <div className="paper-grid min-h-dvh px-2 py-3 sm:px-4 sm:py-5 lg:px-6 lg:py-6">
      <ScrollProgress />
      <SheetFrame
        /* Size and placement on the outer sheet; content layout on the
           inner one. Putting the max-width on the inner element lets the
           two hairlines drift apart on a wide screen. */
        className="mx-auto w-full max-w-[1600px]"
        innerClassName="flex min-h-[calc(100dvh-4rem)] flex-col"
      >
        {/* First thing in the tab order, invisible until focused. Without it
            a keyboard user walks the whole header — brand, four nav links,
            the account menu — on every single page before reaching the
            content they came for. */}
        <a
          href="#main"
          className="sr-only z-50 focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:border focus:border-marigold focus:bg-paper-raised focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-ink"
        >
          Skip to content
        </a>
        <StickyHeader>
          <SiteHeader />
        </StickyHeader>
        <DemoBanner />
        <main id="main" tabIndex={-1} className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </SheetFrame>
    </div>
    </SiteClickSpark>
  );
}
