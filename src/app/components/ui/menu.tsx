"use client";
import * as React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/app/components/shadcn/dropdown-menu";
import { KeyHint } from "@/app/components/shortcuts/KeyHint";
import type { ShortcutId } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import { LAYER } from "./layers";

/*
 * R3 kit addition: the dropdown menu (not drawn on board 02; it uses the account menu's look from R1's shell).
 * Radix DropdownMenu: arrow keys, Home/End, type-ahead, Esc and focus back to the trigger. A raised card
 * (elevation 1, `shadow-raised`), 4 px padding; items are 44 px, Lato 700 16, `text-secondary`, highlighted on
 * `surface-sunken` in `text-primary`. A destructive item is `text-error` (the delete of board 02). An item's action
 * runs once the menu has closed, so a dialog it opens hands focus back to the menu's trigger.
 */

/** The item classes; exported for tests and for the shell's account menu. */
export const MENU_ITEM_CLASSES =
  "flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-control px-3 font-body text-base font-bold leading-6 text-secondary outline-none " +
  "focus:bg-surface-sunken focus:text-primary data-[highlighted]:bg-surface-sunken data-[highlighted]:text-primary " +
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-45 [&_svg]:size-5 [&_svg]:shrink-0";

export const MENU_CONTENT_CLASSES =
  `${LAYER.popover} min-w-[220px] rounded-card border border-border bg-surface-raised p-1 text-primary shadow-raised`;

export interface MenuProps {
  /** The button that opens the menu (rendered `asChild`): a kit `Button` with an `aria-label`. */
  trigger: React.ReactElement;
  children: React.ReactNode;
  align?: "start" | "end";
  /** Gallery only: open from the start. */
  defaultOpen?: boolean;
}

interface MenuContextValue {
  /** Runs an item's action with focus already back on the trigger. */
  select: (action: () => void) => void;
}

const MenuContext = React.createContext<MenuContextValue | null>(null);

export function Menu({ trigger, children, align = "end", defaultOpen }: MenuProps) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const selected = React.useRef(false);
  const ctx = React.useMemo<MenuContextValue>(
    () => ({
      select: (action) => {
        selected.current = true;
        // Once the menu has closed: focus the trigger, then act. A dialog the action opens records the trigger as
        // its opener, so closing that dialog brings focus back here instead of leaving it on <body>.
        window.setTimeout(() => {
          triggerRef.current?.focus();
          action();
        }, 0);
      },
    }),
    []
  );
  return (
    <MenuContext.Provider value={ctx}>
      <DropdownMenu modal={false} defaultOpen={defaultOpen}>
        <DropdownMenuTrigger asChild ref={triggerRef}>
          {trigger}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align={align}
          sideOffset={6}
          className={MENU_CONTENT_CLASSES}
          onCloseAutoFocus={(e) => {
            // After a selection focus was already moved (above); Radix's late refocus must not pull it out of a dialog.
            if (selected.current) {
              selected.current = false;
              e.preventDefault();
            }
          }}
        >
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    </MenuContext.Provider>
  );
}

export interface MenuItemProps {
  onSelect: () => void;
  children: React.ReactNode;
  icon?: React.ReactNode;
  destructive?: boolean;
  disabled?: boolean;
  /** FEAT-34: its key, at the end of the item. */
  shortcut?: ShortcutId;
}

export function MenuItem({ onSelect, children, icon, destructive, disabled, shortcut }: MenuItemProps) {
  const menu = React.useContext(MenuContext);
  return (
    <DropdownMenuItem
      disabled={disabled}
      data-key={shortcut}
      onSelect={() => (menu ? menu.select(onSelect) : onSelect())}
      className={cn(MENU_ITEM_CLASSES, destructive && "text-error focus:text-error data-[highlighted]:text-error")}
    >
      {icon ? <span aria-hidden="true" className="contents">{icon}</span> : null}
      {shortcut ? <span className="flex-1">{children}</span> : children}
      {shortcut ? <KeyHint id={shortcut} className={destructive ? "text-inherit" : undefined} /> : null}
    </DropdownMenuItem>
  );
}

export function MenuSeparator() {
  return <DropdownMenuSeparator className="mx-1 my-1 h-px bg-border" />;
}
