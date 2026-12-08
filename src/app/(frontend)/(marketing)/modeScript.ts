/**
 * RD-6 (plan 58 §2): the marketing wrapper follows the device's light or dark, never the visitor's own theme.
 * The inline script runs right after the wrapper's opening tag (so before first paint) and sets its `data-mode`;
 * `ModeSync` keeps it in step when the device changes. Exported as a function so a test can run it against a
 * fake element and `matchMedia`. SEC-10 (CSP) will need a nonce or a hash for this inline script, as for
 * NO_FLASH_SCRIPT.
 */
export function applyDeviceMode(el: { setAttribute(name: string, value: string): void } | null | undefined, mm: (query: string) => { matches: boolean }): void {
  try {
    if (el) el.setAttribute("data-mode", mm("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  } catch {
    /* never block the page */
  }
}

export const DEVICE_DARK_QUERY = "(prefers-color-scheme: dark)";

/** The inline `<script>` body: the function above, on the script's parent (the wrapper). */
export const MK_MODE_SCRIPT = `(${applyDeviceMode.toString()})(document.currentScript&&document.currentScript.parentElement,function(q){return window.matchMedia(q)})`;
