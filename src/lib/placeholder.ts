/**
 * Imagery for seeded listings.
 *
 * Real listings carry real photographs through the upload pipeline. These
 * stand in for the demo catalogue: 3D isometric renders of the actual object,
 * built from the primitives in ./iso and shaded by one light source, so a
 * grid of them looks like one product set rather than a pile of clip art.
 *
 * They are rendered rather than photographed because a student marketplace
 * has no rights to real product photography, and this repository is public.
 *
 * The object is chosen by matching the listing title against the table near
 * the bottom, most specific pattern first, so "laptop cooling pad" is a
 * cooling pad rather than the laptop it would also match.
 */
import { box, cylinder, groundShadow, lying, shade, sphere } from "./iso";

/* The eight category accents from globals.css, light-theme values. An SVG
   file is served to both themes and cannot read a CSS variable, so these are
   the light values; the renders are mid-tone enough to hold up on the dark
   theme's dimmer surfaces. */
const ACCENT: Record<string, { ink: string; wash: string; grid: string }> = {
  textbooks: { ink: "#b8802a", wash: "#f7f2e6", grid: "#ece2cd" },
  "calculators-instruments": { ink: "#3f6fae", wash: "#eef2f8", grid: "#dde5f0" },
  electronics: { ink: "#1b8187", wash: "#eaf4f4", grid: "#d6e8e8" },
  "lab-equipment": { ink: "#4b8044", wash: "#eef4ed", grid: "#dde9db" },
  stationery: { ink: "#7d5fbd", wash: "#f1eef8", grid: "#e3ddf0" },
  "hostel-essentials": { ink: "#bc6534", wash: "#f8f0ea", grid: "#efded1" },
  "bags-luggage": { ink: "#a64f76", wash: "#f7edf1", grid: "#eedbe3" },
  "sports-fitness": { ink: "#7b8a2e", wash: "#f2f4e8", grid: "#e4e8d2" },
};

const FALLBACK = { ink: "#6c8279", wash: "#eef0ea", grid: "#dfe4dd" };

/** FNV-1a. Deterministic, so a listing always gets the same render. */
function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, (ch) =>
    ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch === "&" ? "&amp;" : ch === '"' ? "&quot;" : "&apos;",
  );
}

export function placeholderInitials(title: string): string {
  const letters = title
    .split(/\s+/)
    .filter((word) => /^[A-Za-z0-9]/.test(word))
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
  return letters || "–";
}

/* ---------------------------------------------------------------------------
   The objects

   Each takes the category colour and returns isometric geometry centred on
   the origin, sitting on the ground plane (z = 0). A neutral grey is mixed in
   for parts that read as plastic or metal rather than as the product's own
   colour, so a calculator does not come out monochrome.
   --------------------------------------------------------------------------- */

type Build = (c: string) => string;

const GREY = "#8b9a94";
const DARK = "#3d4a46";

const book: Build = (c) =>
  groundShadow(132, 56) +
  box(190, 140, 16, shade(c, 0.9), { z: 0 }) +
  box(184, 134, 12, "#f3f1ea", { z: 16 }) +
  box(190, 140, 14, c, { z: 28 }) +
  /* A spine stripe and two ruled lines, so it reads as a book and not a slab. */
  box(16, 140, 15, shade(c, 0.66), { x: -87, z: 28 }) +
  box(96, 8, 16, shade(c, 1.5), { x: 18, y: -28, z: 28 }) +
  box(70, 8, 16, shade(c, 1.5), { x: 5, y: -6, z: 28 });

const bookStack: Build = (c) =>
  groundShadow(136, 58) +
  box(190, 142, 18, shade(c, 0.78), { z: 0 }) +
  box(178, 132, 16, shade(c, 1.12), { x: 6, y: 4, z: 18 }) +
  box(186, 138, 17, c, { x: -4, y: -3, z: 34 }) +
  box(16, 138, 18, shade(c, 0.6), { x: -89, y: -3, z: 34 });

const calculator: Build = (c) =>
  groundShadow(104, 52) +
  box(120, 180, 18, shade(c, 0.88)) +
  box(96, 54, 6, "#dfe8e4", { y: -52, z: 18 }) +
  Array.from({ length: 4 }, (_, r) =>
    Array.from({ length: 3 }, (_, k) =>
      box(22, 22, 7, k === 2 && r === 3 ? shade(c, 1.35) : GREY, {
        x: -32 + k * 32, y: -6 + r * 28, z: 18,
      }),
    ).join(""),
  ).join("");

const headphones: Build = (c) =>
  groundShadow(118, 50) +
  box(28, 28, 118, shade(c, 0.95), { x: -78 }) +
  box(28, 28, 118, shade(c, 0.95), { x: 78 }) +
  box(184, 24, 20, c, { z: 112 }) +
  cylinder(34, 54, shade(c, 1.08), { x: -78 }) +
  cylinder(34, 54, shade(c, 1.08), { x: 78 }) +
  cylinder(22, 60, DARK, { x: -78 }) +
  cylinder(22, 60, DARK, { x: 78 });

const speaker: Build = (c) =>
  groundShadow(112, 46) + lying(52, 170, c) + lying(16, 174, shade(c, 0.5));

const backpack: Build = (c) =>
  groundShadow(104, 48) +
  box(124, 86, 170, c) +
  box(128, 20, 96, shade(c, 0.78), { y: 40, z: 20 }) +
  box(96, 10, 34, shade(c, 1.3), { y: 46, z: 36 }) +
  box(26, 54, 24, shade(c, 0.62), { x: -36, y: -44, z: 170 }) +
  box(26, 54, 24, shade(c, 0.62), { x: 36, y: -44, z: 170 });

const trolley: Build = (c) =>
  groundShadow(112, 50) +
  box(150, 86, 184, c, { z: 16 }) +
  box(154, 90, 10, shade(c, 0.55), { z: 190 }) +
  box(14, 14, 56, GREY, { x: -42, z: 200 }) +
  box(14, 14, 56, GREY, { x: 42, z: 200 }) +
  box(112, 12, 12, GREY, { z: 250 }) +
  cylinder(15, 14, DARK, { x: -56, y: 30 }) +
  cylinder(15, 14, DARK, { x: 56, y: 30 });

const kettle: Build = (c) =>
  groundShadow(94, 42) +
  cylinder(62, 22, DARK) +
  cylinder(58, 112, c, { z: 22, taper: 0.9 }) +
  cylinder(40, 16, shade(c, 1.28), { z: 134 }) +
  box(16, 16, 76, shade(c, 0.7), { x: 66, y: 34, z: 36 }) +
  box(20, 20, 14, shade(c, 1.2), { z: 150 });

const flask: Build = (c) =>
  groundShadow(88, 40) +
  cylinder(66, 54, shade(c, 1.1), { taper: 0.52 }) +
  cylinder(34, 86, shade(c, 1.22), { z: 54, taper: 0.72 }) +
  cylinder(24, 22, shade(c, 0.9), { z: 140 }) +
  cylinder(58, 26, c, { taper: 0.82 });

const beakerSet: Build = (c) =>
  groundShadow(112, 46) +
  cylinder(44, 86, shade(c, 1.18), { x: -50, taper: 0.96 }) +
  cylinder(44, 34, c, { x: -50, taper: 0.98 }) +
  cylinder(34, 62, shade(c, 1.22), { x: 46, y: 24, taper: 0.96 }) +
  cylinder(34, 24, c, { x: 46, y: 24, taper: 0.98 });

const compass: Build = (c) =>
  groundShadow(86, 38) +
  box(16, 16, 148, GREY, { x: -26, y: -14 }) +
  box(16, 16, 148, shade(c, 1.05), { x: 26, y: 14 }) +
  cylinder(20, 18, c, { z: 148 }) +
  box(10, 10, 30, DARK, { x: -26, y: -14, z: -2 });

const geometryBox: Build = (c) =>
  groundShadow(112, 48) +
  box(176, 110, 30, c) +
  box(164, 98, 8, shade(c, 1.4), { z: 30 }) +
  box(96, 12, 12, GREY, { y: -24, z: 34 }) +
  box(64, 10, 11, DARK, { y: 4, z: 34 });

const drawingBoard: Build = (c) =>
  groundShadow(140, 56) +
  box(230, 160, 14, shade(c, 0.86)) +
  box(216, 148, 6, "#f6f4ee", { z: 14 }) +
  box(200, 8, 8, c, { y: -62, z: 20 }) +
  box(10, 140, 9, shade(c, 0.7), { x: -96, z: 20 });

const notebook: Build = (c) =>
  groundShadow(118, 50) +
  box(150, 184, 12, shade(c, 0.9)) +
  box(144, 178, 9, "#f5f3ec", { z: 12 }) +
  box(150, 184, 11, c, { z: 21 }) +
  Array.from({ length: 5 }, (_, i) =>
    cylinder(7, 10, GREY, { x: -62, y: -64 + i * 32, z: 21 }),
  ).join("");

const pens: Build = (c) =>
  groundShadow(92, 40) +
  cylinder(44, 86, shade(c, 0.82), { taper: 0.94 }) +
  [-18, 2, 22].map((x, i) =>
    cylinder(7, 120 + i * 10, [c, shade(c, 1.3), DARK][i]!, { x, y: i * 8 - 8, z: 70 }),
  ).join("");

const folder: Build = (c) =>
  groundShadow(124, 52) +
  box(186, 130, 10, shade(c, 0.76)) +
  box(180, 124, 8, "#f6f4ee", { z: 10 }) +
  box(186, 130, 9, c, { z: 18 }) +
  box(62, 12, 11, shade(c, 1.4), { x: 50, y: -56, z: 18 });

const pcb: Build = (c) =>
  groundShadow(124, 52) +
  box(196, 136, 10, shade(c, 0.74)) +
  box(66, 54, 16, DARK, { z: 10 }) +
  box(34, 26, 12, shade(c, 1.3), { x: -58, y: 34, z: 10 }) +
  box(26, 26, 20, GREY, { x: 62, y: -32, z: 10 }) +
  Array.from({ length: 6 }, (_, i) =>
    box(12, 10, 14, shade(c, 1.45), { x: -70 + i * 26, y: -56, z: 10 }),
  ).join("");

const multimeter: Build = (c) =>
  groundShadow(96, 46) +
  box(118, 174, 26, c) +
  box(92, 52, 6, "#dfe8e4", { y: -50, z: 26 }) +
  cylinder(28, 10, DARK, { y: 22, z: 26 }) +
  cylinder(9, 12, shade(c, 1.4), { x: -32, y: 68, z: 26 }) +
  cylinder(9, 12, DARK, { x: 32, y: 68, z: 26 });

const laptopStand: Build = (c) =>
  groundShadow(124, 50) +
  box(168, 20, 12, shade(c, 0.78), { y: 48 }) +
  box(168, 20, 12, shade(c, 0.78), { y: -48 }) +
  box(176, 128, 10, c, { z: 44 }) +
  box(20, 110, 44, shade(c, 0.66), { x: -74, z: 0 }) +
  box(20, 110, 44, shade(c, 0.66), { x: 74, z: 0 });

const coolingPad: Build = (c) =>
  groundShadow(128, 52) +
  box(200, 144, 16, c) +
  cylinder(38, 6, shade(c, 0.6), { x: -46, z: 16 }) +
  cylinder(38, 6, shade(c, 0.6), { x: 46, z: 16 }) +
  cylinder(10, 9, GREY, { x: -46, z: 22 }) +
  cylinder(10, 9, GREY, { x: 46, z: 22 });

const mouse: Build = (c) =>
  groundShadow(74, 38) +
  box(84, 128, 34, c) +
  box(80, 60, 10, shade(c, 1.25), { y: -32, z: 34 }) +
  box(8, 22, 12, DARK, { y: -40, z: 42 });

const charger: Build = (c) =>
  groundShadow(84, 38) +
  box(110, 110, 56, c) +
  box(14, 14, 30, GREY, { x: -22, z: 56 }) +
  box(14, 14, 30, GREY, { x: 22, z: 56 }) +
  lying(7, 120, DARK, { y: 70, z: 0 });

const sleeve: Build = (c) =>
  groundShadow(126, 52) +
  box(204, 140, 26, c) +
  box(204, 140, 5, shade(c, 0.62), { z: 26 }) +
  box(44, 12, 8, shade(c, 1.35), { x: 62, y: -62, z: 28 });

const goggles: Build = (c) =>
  groundShadow(104, 42) +
  box(176, 56, 48, shade(c, 1.05), { z: 10 }) +
  box(150, 44, 30, "#dcebe6", { y: -10, z: 20 }) +
  box(40, 14, 12, DARK, { x: -100, y: 10, z: 34 }) +
  box(40, 14, 12, DARK, { x: 100, y: 10, z: 34 });

const labCoat: Build = (c) =>
  groundShadow(98, 44) +
  box(132, 62, 186, "#f1f3ef") +
  box(10, 62, 186, shade(c, 0.9), { x: 0 }) +
  box(44, 10, 34, shade(c, 1.1), { x: 38, y: -32, z: 54 }) +
  box(54, 54, 26, shade(c, 0.8), { z: 186 }) +
  box(36, 36, 18, c, { z: 212 });

const dumbbell: Build = (c) =>
  groundShadow(118, 44) +
  lying(16, 110, GREY) +
  lying(46, 42, shade(c, 1.0), { x: -82 }) +
  lying(46, 42, shade(c, 1.0), { x: 82 });

const bat: Build = (c) =>
  groundShadow(78, 112) +
  box(92, 44, 22, shade(c, 1.12), { y: 40 }) +
  box(92, 44, 10, shade(c, 0.8), { y: 40, z: 22 }) +
  box(34, 110, 20, shade(c, 0.9), { y: -60, z: 2 }) +
  box(34, 24, 22, DARK, { y: -108, z: 2 });

const ball: Build = (c) => groundShadow(70, 30) + sphere(72, c);

const mattress: Build = (c) =>
  groundShadow(142, 64) +
  box(230, 160, 44, shade(c, 1.1)) +
  box(222, 152, 6, shade(c, 1.35), { z: 44 }) +
  box(230, 160, 8, c, { z: 0 });

const bucket: Build = (c) =>
  groundShadow(82, 38) +
  cylinder(50, 112, c, { taper: 1.22 }) +
  cylinder(61, 12, shade(c, 1.3), { z: 112, taper: 1.0 });

const rack: Build = (c) =>
  groundShadow(124, 52) +
  box(14, 14, 160, GREY, { x: -86, y: 40 }) +
  box(14, 14, 160, GREY, { x: 86, y: 40 }) +
  box(14, 14, 160, shade(c, 0.9), { x: -86, y: -40 }) +
  box(14, 14, 160, shade(c, 0.9), { x: 86, y: -40 }) +
  Array.from({ length: 4 }, (_, i) =>
    box(180, 8, 7, c, { y: -34 + i * 24, z: 150 }),
  ).join("");

/* Most specific pattern first. */
const MATCHERS: Array<[RegExp, Build]> = [
  [/cooling pad/i, coolingPad],
  [/laptop sleeve|sleeve/i, sleeve],
  [/laptop stand|stand/i, laptopStand],
  [/charger|adapter/i, charger],
  [/mouse/i, mouse],
  [/headphone|earphone|rockerz|wh-ch/i, headphones],
  [/speaker|jbl|boombox/i, speaker],
  [/multimeter/i, multimeter],
  [/arduino|raspberry|esp32|component kit|resistor|breadboard|development board/i, pcb],
  [/drawing board|drafter/i, drawingBoard],
  [/geometry box|drawing set|rotring/i, geometryBox],
  [/compass|divider/i, compass],
  [/graph book|notebook|classmate|register/i, notebook],
  [/pen|pencil|marker/i, pens],
  [/folder|document file/i, folder],
  [/lab coat|apron/i, labCoat],
  [/goggle|safety/i, goggles],
  [/glassware|beaker/i, beakerSet],
  [/flask|dissection|burette|pipette/i, flask],
  [/trolley|suitcase|luggage|duffel/i, trolley],
  [/backpack|rucksack|wildcraft|bag/i, backpack],
  [/kettle|heater|induction/i, kettle],
  [/mattress|pillow|bedsheet|quilt/i, mattress],
  [/bucket|mug/i, bucket],
  [/drying rack|rack|hanger/i, rack],
  [/dumbbell|weight|kettlebell/i, dumbbell],
  [/cricket bat|bat|racket|racquet/i, bat],
  [/football|volleyball|basketball|ball/i, ball],
  [/calculator|casio|classwiz|fx-/i, calculator],
  [/set|papers|material|booklet/i, bookStack],
  [/.*/, book],
];

function pick(title: string): Build {
  for (const [pattern, build] of MATCHERS) if (pattern.test(title)) return build;
  return book;
}

export function placeholderSvg(title: string, key: string, categorySlug?: string): string {
  const theme = (categorySlug && ACCENT[categorySlug]) || FALLBACK;
  const build = pick(title);
  /* A small deterministic yaw so a shelf of the same object — and the
     catalogue is mostly books — does not look like one tile repeated. */
  const yaw = ((hash(key) % 7) - 3) * 1.1;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <pattern id="g" width="50" height="50" patternUnits="userSpaceOnUse">
      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="${theme.grid}" stroke-width="1"/>
    </pattern>
    <linearGradient id="lift" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="${theme.wash}"/>
  <rect width="800" height="800" fill="url(#g)"/>
  <rect width="800" height="800" fill="url(#lift)"/>
  <rect x="24.5" y="24.5" width="751" height="751" fill="none" stroke="${theme.grid}" stroke-width="1"/>
  <g transform="translate(400 452) rotate(${yaw.toFixed(2)}) scale(1.12)">${build(theme.ink)}
  </g>
</svg>`;
}
