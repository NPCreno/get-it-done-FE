"use client";
import { createContext, useContext } from "react";

/**
 * FEAT-16g: a bulletin widget's size in grid cells (12 columns, 80 px rows). Cards read it to reflow per the
 * detailed A design; `null` means the card is on the Legacy Today page and draws as it always has.
 */
export type WidgetSize = { w: number; h: number };
export const WidgetSizeContext = createContext<WidgetSize | null>(null);
export const useWidgetSize = () => useContext(WidgetSizeContext);
