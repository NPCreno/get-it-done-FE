"use client";

import * as React from "react";
import { CalendarField, type StartDay } from "./datePicker";

/**
 * R5 (board 14): InputBox's `datewithtime` type: the date field with a Time row and "Done" (see
 * `CalendarField`). Picking a day keeps the time typed so far; a day picked before any time is local midnight.
 */
interface DatePickerProps extends StartDay {
  date?: Date;
  setDate: (date: Date) => void;
  customClass?: string;
  placeholder?: string;
  /** Control wiring from InputBox: id of the trigger, label and error elements. */
  id?: string;
  labelId?: string;
  errorId?: string;
  invalid?: boolean;
  disabled?: boolean;
}

export function DatePickerWithTime(props: DatePickerProps) {
  return <CalendarField {...props} withTime />;
}
