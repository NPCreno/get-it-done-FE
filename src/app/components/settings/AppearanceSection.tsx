"use client";
import { useId } from "react";
import { AlertCircle, Check, Monitor, Moon, Sun } from "lucide-react";
import { APP_THEMES, type AppTheme } from "@/app/contracts/enums";
import PomodoroStylePicker from "@/app/components/pomodoro/PomodoroStylePicker";
import { useAppearance } from "@/hooks/useAppearance";
import {
  APP_THEME_NAMES,
  ENABLED_THEMES,
  appearanceStatusText,
  enabledTheme,
  type AppearanceStatus,
  type Mode,
  type ResolvedMode,
} from "@/lib/appearance";
import { useSetAppearance } from "@/lib/query/mutations";
import { cn } from "@/lib/utils";
import { MODE_CARDS, SETTINGS_COPY, modeHint } from "./settingsCopy";
import { GROUP_LABEL, SettingsSection } from "./SettingsSection";

const COPY = SETTINGS_COPY.appearance;
const MODE_ICONS: Record<Mode, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };
const RING =
  "has-[:focus-visible]:[outline-style:solid] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring";

/**
 * Board 11's Appearance section holding board 20's three groups (plan 55-R4b §2): Theme (live-preview cards;
 * Calm and Field notes "Coming soon" while ENABLED_THEMES is Classic only), Mode (board 11's radio cards,
 * named "Mode" as board 20 does) and the Pomodoro timer (board 17D). Each applies at once and saves on its own.
 */
export default function AppearanceSection() {
  const { resolvedMode } = useAppearance();
  const { appearance, pick, status } = useSetAppearance();
  const shownTheme = enabledTheme(appearance.theme);
  const themeName = useId();
  const modeName = useId();

  return (
    <SettingsSection id="settings-appearance" title={COPY.title} description={COPY.description} bodyClassName="gap-6">
      <fieldset className="m-0 flex min-w-0 flex-col border-0 p-0">
        <legend className={cn(GROUP_LABEL, "mb-2.5 p-0")}>{COPY.theme}</legend>
        <div className="grid grid-cols-3 gap-2">
          {APP_THEMES.map((t) => {
            const enabled = ENABLED_THEMES.includes(t);
            const on = t === shownTheme;
            return (
              <label
                key={t}
                aria-disabled={enabled ? undefined : true}
                className={cn(
                  "relative flex min-w-0 flex-col gap-2 rounded-[calc(var(--r-card)/1.5)] font-body",
                  RING,
                  enabled ? "cursor-pointer" : "cursor-not-allowed",
                  on ? "border-2 border-accent-text bg-accent-subtle p-[5px] pb-[9px]" : "border border-border p-1.5 pb-2.5"
                )}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={themeName}
                  value={t}
                  checked={on}
                  disabled={!enabled}
                  onChange={() => pick({ theme: t, mode: appearance.mode })}
                />
                <ThemePreview theme={t} mode={resolvedMode} />
                <span className="flex min-w-0 items-start justify-between gap-1.5 px-1">
                  <span className="flex min-w-0 flex-col">
                    <span className={cn("text-sm font-black leading-[18px]", enabled ? "text-primary" : "text-secondary")}>
                      {APP_THEME_NAMES[t]}
                    </span>
                    {!enabled && <span className="text-xs leading-4 text-secondary">Coming soon</span>}
                  </span>
                  {enabled && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-[18px] shrink-0 place-items-center rounded-full border-2",
                        on ? "border-accent-text" : "border-[color:var(--text-secondary)]"
                      )}
                    >
                      {on && <span className="size-2 rounded-full bg-accent-text" />}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="m-0 flex min-w-0 flex-col border-0 p-0">
        <legend className={cn(GROUP_LABEL, "mb-2.5 p-0")}>{COPY.mode}</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {MODE_CARDS.map((c) => {
            const on = c.value === appearance.mode;
            const Icon = MODE_ICONS[c.value];
            return (
              // The name sits one level deeper than the rule looks (in board 11's icon row); it is the label's text.
              // eslint-disable-next-line jsx-a11y/label-has-associated-control
              <label
                key={c.value}
                className={cn(
                  "flex min-h-11 cursor-pointer items-start gap-3 rounded-card bg-surface-raised md:flex-col md:gap-2",
                  RING,
                  on ? "border-2 border-accent-text bg-accent-subtle p-[13px]" : "border border-border-strong p-[14px]"
                )}
              >
                <input
                  type="radio"
                  name={modeName}
                  value={c.value}
                  checked={on}
                  onChange={() => pick({ theme: appearance.theme, mode: c.value })}
                  className="m-0 mt-[3px] size-[18px] shrink-0 cursor-pointer [accent-color:var(--accent-text)] focus-visible:outline-none"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-2 font-bold">
                    <Icon aria-hidden="true" className={cn("size-5", on && "text-accent-text")} strokeWidth={2} />
                    {c.name}
                  </span>
                  <span className="text-sm leading-5 text-secondary">{modeHint(c.value, resolvedMode)}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <StatusLine status={status} />

      {/* FEAT-10 (board 17D): saves on change, on its own. */}
      <PomodoroStylePicker />
    </SettingsSection>
  );
}

/** Boards 17D and 20: "Saving…", "Saved. Field notes is on." (cleared after 3 s), or the roll-back sentence. */
function StatusLine({ status }: { status: AppearanceStatus }) {
  const tone = status.kind === "saved" ? "text-success" : status.kind === "failed" ? "text-error" : "text-secondary";
  return (
    <p role="status" className={cn("-mt-3 flex min-h-[18px] items-center gap-1.5 font-body text-[13px] font-bold leading-[18px]", tone)}>
      {status.kind === "saving" && (
        <span aria-hidden="true" className="size-3 rounded-full border-2 border-border border-t-[color:var(--text-secondary)] motion-safe:animate-spin" />
      )}
      {status.kind === "saved" && <Check aria-hidden="true" className="size-3.5" strokeWidth={2.5} />}
      {status.kind === "failed" && <AlertCircle aria-hidden="true" className="size-3.5" strokeWidth={2.5} />}
      {appearanceStatusText(status)}
    </p>
  );
}

/**
 * A tiny live preview, drawn in the theme's OWN tokens: the `data-theme`/`data-mode` scope makes every `th-*`
 * class inside resolve to that theme, whatever the page theme is. Decorative.
 */
function ThemePreview({ theme, mode }: { theme: AppTheme; mode: ResolvedMode }) {
  return (
    <span
      aria-hidden="true"
      data-theme={theme}
      data-mode={mode}
      className="flex h-[78px] gap-1 overflow-hidden rounded-[calc(var(--r-card)/2)] bg-th-page p-1.5"
    >
      {theme !== "field" && (
        <span className={`w-4 rounded-[3px] bg-th-card ${theme === "calm" ? "border border-th-line" : ""}`} />
      )}
      <span className={`flex min-w-0 flex-1 flex-col gap-1 ${theme === "field" ? "pl-0.5" : ""}`}>
        {theme === "classic" && <span className="font-rancho text-base leading-4 text-th-acc">Done!</span>}
        {theme === "calm" && <span className="font-head text-[13px] leading-4 text-th-ink [font-weight:var(--w-head)]">Aa</span>}
        {theme === "field" && (
          <span className="font-head text-lg leading-4 text-th-ink">
            Aa <i className="text-th-acc-t">aa</i>
          </span>
        )}
        <span
          className={`flex flex-1 items-end gap-[3px] bg-th-card p-1 ${
            theme === "field" ? "rounded-[10px]" : theme === "calm" ? "rounded border border-th-line" : "rounded"
          }`}
        >
          <PreviewBar theme={theme} height="40%" tone="low" />
          <PreviewBar theme={theme} height="80%" tone="high" />
          <PreviewBar theme={theme} height="55%" tone="mid" />
        </span>
      </span>
    </span>
  );
}

/** Board 20's three bars: Classic amber, Calm amber with a green peak, Field green with marigold. */
function PreviewBar({ theme, height, tone }: { theme: AppTheme; height: string; tone: "low" | "high" | "mid" }) {
  const colour =
    theme === "field"
      ? { low: "bg-th-acc-sub", high: "bg-th-acc", mid: "bg-th-hi" }[tone]
      : tone === "high"
        ? theme === "calm"
          ? "bg-th-ok"
          : "bg-th-acc"
        : "bg-primary-200";
  return <span style={{ height }} className={`flex-1 ${theme === "field" ? "rounded-full" : "rounded-sm"} ${colour}`} />;
}
