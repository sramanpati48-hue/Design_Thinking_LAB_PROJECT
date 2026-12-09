"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

import { THEME_STORAGE_KEY, type Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * Light / dark / follow-the-system, as three radio buttons rather than a
 * two-state switch.
 *
 * A switch can only say "light" or "dark", so the moment anyone touches it
 * the site stops following the OS and there is no way back. Three options
 * cost one more button and keep "system" reachable, which is the setting
 * most people actually want.
 *
 * It is a `radiogroup`, not three buttons: arrow keys move between options
 * and only the selected one is a tab stop, which is what a screen-reader
 * user expects from a set of mutually exclusive choices.
 *
 * The choice lives in `localStorage` — browser state, not React state — so
 * it is read with `useSyncExternalStore` rather than copied into `useState`
 * inside an effect. The effect version renders once with the wrong value
 * and then again with the right one, which is both a wasted render and a
 * visible flicker on the control.
 */
const OPTIONS: { value: Theme; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "system", label: "System", Icon: Monitor },
  { value: "dark", label: "Dark", Icon: Moon },
];

/* `storage` only fires in *other* tabs, so a write here has to announce
   itself. The set is module-level: one store, however many toggles mount. */
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    /* Private mode. "system" is the right answer anyway. */
    return "system";
  }
}

/* What the server rendered, and what React hydrates against. The server
   cannot know the choice, so claiming anything else here is a mismatch. */
const serverTheme = (): Theme => "system";

function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, readTheme, serverTheme);

  /* While following the system, keep following it — someone whose laptop
     switches at sunset should see the site switch with it, no reload. */
  useEffect(() => {
    if (theme !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => applyTheme("system");
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [theme]);

  function choose(next: Theme) {
    try {
      if (next === "system") localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* The class below still lands; it just will not survive a reload. */
    }
    applyTheme(next);
    listeners.forEach((notify) => notify());
  }

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className="inline-flex items-center gap-0.5 rounded-[calc(var(--radius)*0.8)] border border-rule bg-paper-sunk p-0.5 shadow-[inset_0_1px_2px_color-mix(in_oklab,var(--ink)_7%,transparent)]"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const selected = theme === value;
        return (
          <button
            key={value}
            id={`theme-${value}`}
            type="button"
            role="radio"
            aria-checked={selected}
            /* Only the selected option is a tab stop; arrow keys do the
               rest. Three tab stops for one setting is two too many. */
            tabIndex={selected ? 0 : -1}
            title={label}
            onClick={() => choose(value)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
              event.preventDefault();
              const index = OPTIONS.findIndex((option) => option.value === theme);
              const step = event.key === "ArrowRight" ? 1 : -1;
              const next = OPTIONS[(index + step + OPTIONS.length) % OPTIONS.length];
              choose(next.value);
              document.getElementById(`theme-${next.value}`)?.focus();
            }}
            className={cn(
              /* Named properties, never `transition-all`: `all` animates
                 anything that happens to change, including layout
                 properties, and costs a style recalculation per frame.

                 The hit area is extended vertically by a pseudo-element
                 to 44px. The visible pill stays small because the header
                 has no room for three 44px controls, and the extension
                 is vertical-only so the three targets tile edge to edge
                 instead of overlapping each other. */
              "relative grid size-7 place-items-center rounded-[calc(var(--radius)*0.6)]",
              "transition-[background-color,color,box-shadow] duration-200",
              "before:absolute before:inset-x-0 before:-inset-y-2 before:content-['']",
              /* Three signals, not one: the pill lifts, the icon takes
                 the accent, and aria-checked carries it to assistive
                 tech. The lift alone is almost invisible in the dark
                 theme, where raised and sunk are a few shades apart. */
              selected
                ? "bg-paper-raised text-marigold shadow-1"
                : "text-ink-faint hover:text-ink-soft",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            <span className="sr-only">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
