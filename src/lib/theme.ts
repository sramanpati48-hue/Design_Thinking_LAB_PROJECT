/**
 * Theme, shared between the inline boot script and the toggle.
 *
 * No `server-only` here: the toggle is a Client Component and needs the
 * same constants, and everything in this file is public by nature.
 */

export type Theme = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "campuscart-theme";

/**
 * The script that runs before first paint.
 *
 * It has to be inline and synchronous. Anything deferred — a module, an
 * effect, even a `<script src>` — runs after the first paint, and the user
 * sees a white flash before the dark theme lands. That flash is the whole
 * reason this is a string of JavaScript rather than a component.
 *
 * Written defensively because it runs before React and before any error
 * boundary exists: Safari in private mode throws on `localStorage`, and an
 * uncaught throw here would leave the page unstyled rather than merely
 * un-themed.
 */
export const THEME_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    var dark = stored === "dark" ||
      (stored !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  } catch (e) {
    /* Storage unavailable. Fall back to the OS setting alone. */
    try {
      document.documentElement.classList.toggle(
        "dark",
        window.matchMedia("(prefers-color-scheme: dark)").matches
      );
    } catch (e2) {}
  }
})();
`.trim();
