/**
 * ARCH-03: the one stacking scale for everything that floats over a page. Use these, never a raw `z-50`
 * or higher, so a toast, a menu or a confirm is never drawn behind the dialog that opened it.
 *
 * Page chrome (sticky bars, the server banner, the timer button) stays at `z-40` or lower. Radix portals
 * every layer to the end of `<body>`, so at the same level the one opened last is on top; a level only
 * has to be higher when something must sit above a layer that may have opened later or stays open.
 * The Bulletin board is its own stacking context (`isolate`), so its widget and sticker z-indexes never
 * reach these layers.
 *
 * Full strings, so Tailwind finds the classes.
 */
export const LAYER = {
  /** Page dialogs and sheets: the kit `Dialog`/`Sheet`, the task editor, Wrap up the day, the focus timer. */
  dialog: "z-50",
  /** Panels that may open over a dialog or sheet: chat, members, API token dialogs. */
  panel: "z-[60]",
  /** A confirm sits above every dialog and panel that can open one (UX-06c). */
  confirm: "z-[70]",
  /** Menus, selects, popovers and date pickers: above whichever dialog or confirm they open in. */
  popover: "z-[75]",
  /** The page toast reports what a dialog did, so it sits above all of them (its Undo stays usable). */
  toast: "z-[80]",
} as const;

export type Layer = keyof typeof LAYER;
