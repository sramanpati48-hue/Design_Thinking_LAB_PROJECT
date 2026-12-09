import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  Instrument_Sans,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google";
import { ThemeScript } from "@/components/layout/theme-script";
import { cn } from "@/lib/utils";
import "./globals.css";

/* Four families, each with a job. See DESIGN.md.
   next/font self-hosts these at build time, so the running app makes no
   request to Google and works with no network. */

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  axes: ["opsz", "wdth"],
  display: "swap",
});

const sans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

/* One serif, for exactly one job: the product word that swaps in the
   headline. It comes from the same superfamily as the body sans, so it sits
   beside it without looking borrowed, and the italic gives the swapping word
   a different voice from the fixed words around it — you can see which part
   of the sentence is alive before it moves. Nothing else uses it. */
const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

/* Pickup codes, roll numbers and order references only. */
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["400", "500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CampusCart",
    template: "%s · CampusCart",
  },
  description:
    "Buy and sell used textbooks, calculators, lab equipment and hostel essentials with students on your own campus.",
  applicationName: "CampusCart",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f1" },
    { media: "(prefers-color-scheme: dark)", color: "#12241f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={cn(display.variable, sans.variable, serif.variable, mono.variable)}
      /* ThemeScript adds `dark` to this element before React hydrates, so
         the class the server rendered and the class in the DOM differ by
         design. */
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
        {/* Scroll reveals start at opacity 0 and are brought in by
            JavaScript. Without this, a reader with JavaScript off — or
            with it still loading on a bad connection — gets a page of
            invisible content rather than an unanimated one. */}
        <noscript>
          <style>{"[data-reveal],[data-reveal] *{opacity:1!important;transform:none!important}"}</style>
        </noscript>
      </head>
      <body className="min-h-dvh bg-paper text-ink antialiased">{children}</body>
    </html>
  );
}
