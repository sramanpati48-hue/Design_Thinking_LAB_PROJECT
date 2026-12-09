/**
 * Imagery for seeded listings.
 *
 * Real listings carry real photographs through the upload pipeline. These
 * stand in for the demo catalogue and are drawn locally, so a seeded site
 * renders with no network at all and nothing is scraped from anyone.
 *
 * They are line drawings of the actual object — a book, a calculator, a
 * kettle — on squared paper, in that category's accent colour. Two reasons
 * for drawings rather than stock photography: a wall of stock photos makes a
 * student marketplace look like a retailer, which is exactly what this is
 * not; and real product photographs belong to whoever took them.
 *
 * The drawing is picked by matching the listing title against the table at
 * the bottom, most specific pattern first, so "laptop cooling pad" gets a
 * cooling pad rather than the laptop it matches later.
 */

/* The eight category accents from globals.css, light-theme values. The SVG is
   a static file served to both themes, so it cannot read a CSS variable;
   these are the light values and the drawings are tuned to sit quietly under
   the dark theme's dimmer surfaces. */
const ACCENT: Record<string, { ink: string; wash: string; grid: string }> = {
  textbooks: { ink: "#8a5d09", wash: "#f7f2e6", grid: "#ece2cd" },
  "calculators-instruments": { ink: "#2f5a96", wash: "#eef2f8", grid: "#dde5f0" },
  electronics: { ink: "#0f6b70", wash: "#eaf4f4", grid: "#d6e8e8" },
  "lab-equipment": { ink: "#3a6b35", wash: "#eef4ed", grid: "#dde9db" },
  stationery: { ink: "#6b4ea8", wash: "#f1eef8", grid: "#e3ddf0" },
  "hostel-essentials": { ink: "#a2542a", wash: "#f8f0ea", grid: "#efded1" },
  "bags-luggage": { ink: "#8f3f63", wash: "#f7edf1", grid: "#eedbe3" },
  "sports-fitness": { ink: "#5f6b22", wash: "#f2f4e8", grid: "#e4e8d2" },
};

const FALLBACK = { ink: "#4a5f57", wash: "#eef0ea", grid: "#dfe4dd" };

/** FNV-1a. Deterministic, so a listing always gets the same drawing. */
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
   The drawings

   Each returns SVG drawn inside a 400×400 box centred on the origin, so the
   caller can place them all the same way. Stroke widths are uniform at 7 so
   every object in a grid reads as one hand. `I` is the accent, `F` a 12%
   fill of it for the solid faces.
   --------------------------------------------------------------------------- */

type Draw = (I: string, F: string) => string;

const book: Draw = (I, F) => `
  <path d="M-150 -170 h200 a46 46 0 0 1 46 46 v248 a46 46 0 0 0 46-46 v-248 a46 46 0 0 0-46-46 h-200 a46 46 0 0 0-46 46 z" fill="${F}"/>
  <path d="M-150 -170 h200 a46 46 0 0 1 46 46 v248" fill="none" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <rect x="-150" y="-170" width="246" height="340" rx="10" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M-150 124 h246" stroke="${I}" stroke-width="7"/>
  <path d="M-108 -108 h120 M-108 -62 h162 M-108 -16 h140" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".6"/>
  <path d="M96 -170 l54 34 v306 l-54 -26" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>`;

const calculator: Draw = (I, F) => `
  <rect x="-118" y="-178" width="236" height="356" rx="22" fill="${F}" stroke="${I}" stroke-width="7"/>
  <rect x="-82" y="-142" width="164" height="74" rx="8" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M-52 -98 h104" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".55"/>
  ${[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) =>
    `<rect x="${-86 + c * 48}" y="${-26 + r * 48}" width="34" height="34" rx="7" fill="none" stroke="${I}" stroke-width="7" opacity="${r === 3 && c === 3 ? 1 : 0.68}"/>`).join("")).join("")}`;

const headphones: Draw = (I, F) => `
  <path d="M-150 36 v-34 a150 150 0 0 1 300 0 v34" fill="none" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <rect x="-178" y="22" width="68" height="128" rx="30" fill="${F}" stroke="${I}" stroke-width="7"/>
  <rect x="110" y="22" width="68" height="128" rx="30" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-144 56 v60 M144 56 v60" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".55"/>`;

const speaker: Draw = (I, F) => `
  <rect x="-170" y="-86" width="340" height="172" rx="86" fill="${F}" stroke="${I}" stroke-width="7"/>
  <circle cx="-62" cy="0" r="52" fill="none" stroke="${I}" stroke-width="7"/>
  <circle cx="-62" cy="0" r="18" fill="none" stroke="${I}" stroke-width="7" opacity=".6"/>
  <circle cx="62" cy="0" r="52" fill="none" stroke="${I}" stroke-width="7"/>
  <circle cx="62" cy="0" r="18" fill="none" stroke="${I}" stroke-width="7" opacity=".6"/>
  <path d="M-170 -120 h340" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".4"/>`;

const backpack: Draw = (I, F) => `
  <path d="M-130 -70 a130 130 0 0 1 260 0 v210 a40 40 0 0 1-40 40 h-180 a40 40 0 0 1-40-40 z" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-74 -92 a74 86 0 0 1 148 0" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M-130 36 h260" stroke="${I}" stroke-width="7"/>
  <rect x="-58" y="68" width="116" height="78" rx="14" fill="none" stroke="${I}" stroke-width="7" opacity=".7"/>`;

const trolley: Draw = (I, F) => `
  <path d="M-128 -110 h256 v250 a30 30 0 0 1-30 30 h-196 a30 30 0 0 1-30-30 z" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-70 -110 v280 M70 -110 v280" stroke="${I}" stroke-width="7" opacity=".45"/>
  <path d="M-62 -110 v-56 h124 v56" fill="none" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <circle cx="-82" cy="196" r="24" fill="none" stroke="${I}" stroke-width="7"/>
  <circle cx="82" cy="196" r="24" fill="none" stroke="${I}" stroke-width="7"/>`;

const kettle: Draw = (I, F) => `
  <path d="M-110 -56 h190 v174 a46 46 0 0 1-46 46 h-98 a46 46 0 0 1-46-46 z" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M80 -14 a58 58 0 0 1 0 104" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M-124 -56 h218" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M-46 -56 v-44 h62 v44" fill="none" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-150 176 h260" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".45"/>`;

const compass: Draw = (I, F) => `
  <circle cx="0" cy="-140" r="26" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-12 -116 l-84 272" fill="none" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M12 -116 l84 272" fill="none" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M-62 36 h124" stroke="${I}" stroke-width="7" opacity=".5"/>
  <path d="M-96 156 l-14 34 M96 156 l14 34" stroke="${I}" stroke-width="7" stroke-linecap="round"/>`;

const board: Draw = (I, F) => `
  <rect x="-176" y="-134" width="352" height="268" rx="10" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-176 -78 h352" stroke="${I}" stroke-width="7" opacity=".45"/>
  <path d="M-96 -134 v268" stroke="${I}" stroke-width="7" opacity=".3"/>
  <path d="M-150 -164 v40 M150 -164 v40" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M-120 60 l76 -76 l54 54 l64 -64" fill="none" stroke="${I}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`;

const flask: Draw = (I, F) => `
  <path d="M-44 -162 v104 l-104 184 a30 30 0 0 0 26 46 h244 a30 30 0 0 0 26-46 l-104-184 v-104" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-70 -162 h140" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M-104 72 h208" stroke="${I}" stroke-width="7" opacity=".55"/>
  <circle cx="-30" cy="120" r="13" fill="${I}" opacity=".4"/>
  <circle cx="34" cy="146" r="9" fill="${I}" opacity=".4"/>`;

const goggles: Draw = (I, F) => `
  <path d="M-168 -42 h336 v76 a56 56 0 0 1-56 56 h-72 a40 40 0 0 1-40-28 a40 40 0 0 1-40 28 h-72 a56 56 0 0 1-56-56 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-168 -42 a120 120 0 0 1 336 0" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M-168 -4 h-46 M168 -4 h46" stroke="${I}" stroke-width="7" stroke-linecap="round"/>`;

const dumbbell: Draw = (I, F) => `
  <rect x="-54" y="-26" width="108" height="52" rx="10" fill="${F}" stroke="${I}" stroke-width="7"/>
  <rect x="-130" y="-74" width="56" height="148" rx="16" fill="${F}" stroke="${I}" stroke-width="7"/>
  <rect x="74" y="-74" width="56" height="148" rx="16" fill="${F}" stroke="${I}" stroke-width="7"/>
  <rect x="-186" y="-48" width="48" height="96" rx="14" fill="${F}" stroke="${I}" stroke-width="7"/>
  <rect x="138" y="-48" width="48" height="96" rx="14" fill="${F}" stroke="${I}" stroke-width="7"/>`;

const bat: Draw = (I, F) => `
  <path d="M-62 -178 h124 v56 a62 62 0 0 1-62 62 a62 62 0 0 1-62-62 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-30 -60 h60 v230 a30 30 0 0 1-60 0 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-30 96 h60 M-30 128 h60" stroke="${I}" stroke-width="7" opacity=".45"/>`;

const ball: Draw = (I, F) => `
  <circle cx="0" cy="0" r="160" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M0 -88 l84 61 -32 99 h-104 l-32-99 z" fill="none" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M0 -88 v-72 M84 -27 l68-50 M52 72 l42 66 M-52 72 l-42 66 M-84 -27 l-68-50" stroke="${I}" stroke-width="7" opacity=".6"/>`;

const board_pcb: Draw = (I, F) => `
  <rect x="-170" y="-124" width="340" height="248" rx="14" fill="${F}" stroke="${I}" stroke-width="7"/>
  <rect x="-96" y="-56" width="112" height="98" rx="8" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M-96 -30 h-54 M-96 6 h-54 M16 -30 h58 M16 6 h58" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".6"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${-150 + i * 50}" y="-116" width="30" height="16" rx="4" fill="${I}" opacity=".35"/>`).join("")}
  <circle cx="112" cy="76" r="20" fill="none" stroke="${I}" stroke-width="7" opacity=".7"/>`;

const laptopStand: Draw = (I, F) => `
  <path d="M-160 104 l116 -200 h88 l-116 200 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M160 104 l-116 -200 h-88" fill="none" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-184 104 h368" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M-96 -96 h192" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".5"/>`;

const mouse: Draw = (I, F) => `
  <path d="M0 -178 a128 128 0 0 1 128 128 v96 a128 128 0 0 1-256 0 v-96 a128 128 0 0 1 128-128 z" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M0 -178 v108" stroke="${I}" stroke-width="7"/>
  <path d="M-128 -70 h256" stroke="${I}" stroke-width="7" opacity=".45"/>
  <rect x="-14" y="-140" width="28" height="48" rx="14" fill="none" stroke="${I}" stroke-width="7"/>`;

const notebook: Draw = (I, F) => `
  <rect x="-130" y="-172" width="260" height="344" rx="14" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-70 -172 v344" stroke="${I}" stroke-width="7" opacity=".5"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="-100" cy="${-120 + i * 54}" r="11" fill="none" stroke="${I}" stroke-width="7" opacity=".6"/>`).join("")}
  <path d="M-34 -96 h128 M-34 -40 h128 M-34 16 h128 M-34 72 h92" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".5"/>`;

const pens: Draw = (I, F) => `
  ${[-96, 0, 96].map((x, i) => `
  <g transform="translate(${x} ${i === 1 ? -14 : 10})">
    <path d="M-30 -158 h60 v226 l-30 56 l-30-56 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M-30 -92 h60" stroke="${I}" stroke-width="7" opacity=".55"/>
    <path d="M-30 68 h60" stroke="${I}" stroke-width="7" opacity=".55"/>
  </g>`).join("")}`;

const folder: Draw = (I, F) => `
  <path d="M-170 -118 h128 l34 46 h178 a16 16 0 0 1 16 16 v190 a16 16 0 0 1-16 16 h-340 a16 16 0 0 1-16-16 v-236 a16 16 0 0 1 16-16 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-186 -16 h372" stroke="${I}" stroke-width="7" opacity=".45"/>
  <path d="M-110 64 h220" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".4"/>`;

const multimeter: Draw = (I, F) => `
  <rect x="-128" y="-176" width="256" height="352" rx="24" fill="${F}" stroke="${I}" stroke-width="7"/>
  <rect x="-88" y="-136" width="176" height="80" rx="8" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M-56 -96 h112" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".55"/>
  <circle cx="0" cy="24" r="62" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M0 24 l0 -44" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <circle cx="-62" cy="134" r="16" fill="none" stroke="${I}" stroke-width="7" opacity=".7"/>
  <circle cx="62" cy="134" r="16" fill="none" stroke="${I}" stroke-width="7" opacity=".7"/>`;

const mattress: Draw = (I, F) => `
  <rect x="-186" y="-74" width="372" height="148" rx="34" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-186 -20 h372" stroke="${I}" stroke-width="7" opacity=".4"/>
  ${[-124, -42, 42, 124].map((x) => `<circle cx="${x}" cy="28" r="13" fill="none" stroke="${I}" stroke-width="7" opacity=".55"/>`).join("")}
  <path d="M-150 96 v34 M150 96 v34" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".5"/>`;

const bucket: Draw = (I, F) => `
  <path d="M-124 -82 h248 l-32 232 a26 26 0 0 1-26 22 h-132 a26 26 0 0 1-26-22 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-140 -82 h280" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M-108 -92 a108 108 0 0 1 216 0" fill="none" stroke="${I}" stroke-width="7" opacity=".6"/>`;

const rack: Draw = (I, _F) => `
  <path d="M-160 -96 l64 248 M160 -96 l-64 248" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M-160 -96 h320" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  ${[0, 1, 2, 3].map((i) => `<path d="M${-142 + i * 10} ${-40 + i * 46} h${284 - i * 20}" stroke="${I}" stroke-width="7" stroke-linecap="round" opacity=".55"/>`).join("")}`;

const charger: Draw = (I, F) => `
  <rect x="-110" y="-146" width="220" height="168" rx="24" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-46 -146 v-44 M46 -146 v-44" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <path d="M0 22 c0 80 -130 48 -130 128" fill="none" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
  <rect x="-154" y="150" width="48" height="28" rx="7" fill="${I}" opacity=".45"/>`;

const coolingPad: Draw = (I, F) => `
  <path d="M-184 86 l54 -170 h260 l54 170 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <circle cx="-66" cy="0" r="52" fill="none" stroke="${I}" stroke-width="7"/>
  <circle cx="66" cy="0" r="52" fill="none" stroke="${I}" stroke-width="7"/>
  <path d="M-66 -52 a52 52 0 0 1 52 52 M66 -52 a52 52 0 0 1 52 52" stroke="${I}" stroke-width="7" opacity=".5" fill="none"/>
  <path d="M-184 86 h368" stroke="${I}" stroke-width="7" stroke-linecap="round"/>`;

const sleeve: Draw = (I, F) => `
  <rect x="-178" y="-116" width="356" height="232" rx="26" fill="${F}" stroke="${I}" stroke-width="7"/>
  <path d="M-178 -46 h356" stroke="${I}" stroke-width="7" opacity=".45"/>
  <path d="M-120 -46 a120 60 0 0 0 240 0" fill="none" stroke="${I}" stroke-width="7" opacity=".6"/>
  <circle cx="134" cy="-80" r="14" fill="none" stroke="${I}" stroke-width="7" opacity=".7"/>`;

const labCoat: Draw = (I, F) => `
  <path d="M-46 -166 l-92 40 a30 30 0 0 0-18 28 v258 a26 26 0 0 0 26 26 h260 a26 26 0 0 0 26-26 v-258 a30 30 0 0 0-18-28 l-92-40 z" fill="${F}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M-46 -166 l46 64 l46-64" fill="none" stroke="${I}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M0 -102 v288" stroke="${I}" stroke-width="7" opacity=".45"/>
  <rect x="34" y="52" width="76" height="70" rx="8" fill="none" stroke="${I}" stroke-width="7" opacity=".7"/>`;

/* Most specific first — "laptop cooling pad" must not fall through to the
   laptop-stand drawing, and "drawing board" must beat "board". */
const MATCHERS: Array<[RegExp, Draw]> = [
  [/cooling pad/i, coolingPad],
  [/laptop (sleeve|bag)|sleeve/i, sleeve],
  [/laptop stand|stand/i, laptopStand],
  [/charger|adapter/i, charger],
  [/mouse/i, mouse],
  [/headphone|earphone|rockerz|wh-ch/i, headphones],
  [/speaker|jbl|boombox/i, speaker],
  [/multimeter/i, multimeter],
  [/arduino|raspberry|esp32|component kit|resistor|breadboard|development board/i, board_pcb],
  [/drawing board|drafter/i, board],
  [/compass|divider|geometry box|drawing set|rotring/i, compass],
  [/graph book|notebook|classmate|register/i, notebook],
  [/pen|pencil|marker/i, pens],
  [/folder|file/i, folder],
  [/lab coat|apron/i, labCoat],
  [/goggle|safety/i, goggles],
  [/glassware|beaker|flask|dissection|burette|pipette/i, flask],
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
  /* Everything left over in the catalogue is a book: every textbook, every
     set of solved papers, every study-material bundle. */
  [/.*/, book],
];

function pick(title: string): Draw {
  for (const [pattern, draw] of MATCHERS) if (pattern.test(title)) return draw;
  return book;
}

export function placeholderSvg(title: string, key: string, categorySlug?: string): string {
  const theme = (categorySlug && ACCENT[categorySlug]) || FALLBACK;
  const draw = pick(title);
  /* A small deterministic rotation so a grid of the same object — and the
     catalogue has a lot of books — does not look like a repeated tile. */
  const tilt = ((hash(key) % 9) - 4) * 0.7;
  const fill = `${theme.ink}1f`; // 12% of the accent

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <pattern id="g" width="50" height="50" patternUnits="userSpaceOnUse">
      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="${theme.grid}" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="800" height="800" fill="${theme.wash}"/>
  <rect width="800" height="800" fill="url(#g)"/>
  <rect x="24.5" y="24.5" width="751" height="751" fill="none" stroke="${theme.grid}" stroke-width="1"/>
  <g transform="translate(400 400) rotate(${tilt.toFixed(2)}) scale(0.92)"
     stroke-linecap="round">${draw(theme.ink, fill)}
  </g>
</svg>`;
}
