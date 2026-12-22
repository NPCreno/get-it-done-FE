"use client";
import * as React from "react";
import { Bell, CalendarCheck, Ellipsis, Folder, Monitor, Plus, Settings2, Sun, Timer, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { TextField } from "@/app/components/ui/field";
import { Select } from "@/app/components/ui/select";
import { Avatar, Badge, Card, DailySegments, EmptyState, InlineAlert, ProgressBar } from "@/app/components/ui/display";
import { Checkbox, NavItem, RadioCards, Switch, Tabs } from "@/app/components/ui/controls";
import { ConfirmDialog, Sheet } from "@/app/components/ui/overlay";
import { ToastView } from "@/app/components/ui/toast";
import { DoneCheck } from "@/app/components/ui/DoneCheck";
import { Menu, MenuItem, MenuSeparator } from "@/app/components/ui/menu";
import { doneTitleClasses } from "@/app/components/ui/doneMoment";
import { LogoTile } from "@/app/components/shell/LogoTile";
import { ThemeWordmarkView } from "@/app/components/brand/ThemeWordmark";
import type { AppTheme } from "@/lib/appearance";

/*
 * R1 /dev/kit: board 02 ("Components · Light / Dark") rebuilt from the kit, once per theme and mode, for the
 * side-by-side check. Development only (page.dev.tsx). The "Focused" examples force the focus ring the board
 * draws; everything else is the live component.
 */

const RING = "[outline-style:solid] outline-2 outline-offset-2 outline-focus-ring";

function Section({ title, kind, children }: { title: string; kind: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5 border-t border-border py-10">
      <div className="flex items-baseline gap-4">
        <h3 className="font-heading text-xl leading-[26px] tracking-[-.01em] [font-weight:var(--w-heading)]">{title}</h3>
        <span className="font-body text-sm font-bold leading-5 text-secondary">{kind}</span>
      </div>
      {children}
    </section>
  );
}

const Cap = ({ children }: { children: React.ReactNode }) => <span className="font-body text-sm leading-5 text-secondary">{children}</span>;

function ButtonColumn({ label, variant, text }: { label: string; variant: "primary" | "secondary" | "ghost" | "destructive"; text: string }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Cap>{label}</Cap>
      <Button variant={variant} size="lg">{text}</Button>
      <Button variant={variant}>{text}</Button>
      <Button variant={variant} size="sm">{text}</Button>
      <Button variant={variant} className={RING}>Focused</Button>
      {variant === "ghost" ? (
        <Button variant="ghost" size="icon" aria-label="More options"><Ellipsis aria-hidden="true" /></Button>
      ) : variant === "destructive" ? (
        <p className="font-body text-sm leading-5 text-secondary">Sizes: lg 52, md 44, sm 36 (pointer-only rows; hit area padded to 44).</p>
      ) : (
        <Button variant={variant} disabled>Disabled</Button>
      )}
    </div>
  );
}

function TaskCard({ stage }: { stage: 1 | 2 | 3 | 4 }) {
  const done = stage > 1;
  return (
    <Card className="px-1">
      <div className="flex min-h-14 items-center gap-2 py-1.5 pl-1 pr-4">
        <DoneCheck done={done} title="Reply to Marta about the lease" onToggle={() => {}} freezePhase={stage === 2 ? "checking" : undefined} />
        <div className="min-w-0 flex-1">
          <p className={stage === 4 ? doneTitleClasses(true) : undefined}>Reply to Marta about the lease</p>
          <div className="flex flex-wrap gap-x-3 gap-y-1 font-body text-sm leading-5 text-secondary">
            {stage === 4 ? (
              <>
                <span className="font-bold text-success">Done. That&apos;s 4 today.</span>
                <a href="#undo" className="text-accent-text">Undo</a>
              </>
            ) : (
              <span>Today</span>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function DaySummary({ day, focused, big, done, total, line, actions }: { day: string; focused: string; big: string; done: number; total: number; line: string; actions: React.ReactNode }) {
  return (
    <Card as="article" className="flex flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <span className="font-body text-sm font-bold leading-5 text-secondary">{day}</span>
        <Badge className="text-secondary-teal"><Timer aria-hidden="true" className="size-4" strokeWidth={2} />{focused}</Badge>
      </div>
      <p className="font-head text-[44px] leading-[44px] tracking-[-.02em] [font-weight:var(--w-head)]">{big}</p>
      <DailySegments done={done} total={total} />
      <p className="text-secondary">{line}</p>
      {actions}
    </Card>
  );
}

function Frame({ theme, mode }: { theme: AppTheme; mode: "light" | "dark" }) {
  const key = `${theme}-${mode}`;
  const [tab, setTab] = React.useState("active");
  const [daily, setDaily] = React.useState(true);
  const [weekly, setWeekly] = React.useState(false);
  const [look, setLook] = React.useState("system");
  const [dialog, setDialog] = React.useState(false);
  const [sheet, setSheet] = React.useState(false);
  const [live, setLive] = React.useState(false);

  return (
    <div className="flex flex-none flex-col gap-4">
      <p className="font-poppins text-[22px] font-semibold leading-7">Components · {theme} · {mode}</p>
      <div data-theme={theme} data-mode={mode} className={`w-[1200px] bg-surface px-14 pb-6 pt-12 font-body text-base leading-6 text-primary [outline-style:solid] outline-1 outline-border`} data-kit-frame={key}>
        <div className="flex items-end justify-between pb-8">
          <div className="flex flex-col gap-2">
            <p className="font-body text-sm font-bold leading-5 text-secondary">shadcn mapping · radius: controls 10, cards 14, pills full</p>
            <h2 className="font-head text-[34px] leading-10 tracking-[-.015em] [font-weight:var(--w-head)]">Core components</h2>
          </div>
          <span className="inline-flex min-h-11 items-center gap-2.5"><LogoTile /><ThemeWordmarkView theme={theme} place="sidebar" /></span>
        </div>

        <Section title="Button" kind="Server · client when it owns a handler">
          <div className="grid grid-cols-4 gap-4">
            <ButtonColumn label="Primary" variant="primary" text="Add task" />
            <ButtonColumn label="Secondary" variant="secondary" text="Move to tomorrow" />
            <ButtonColumn label="Ghost" variant="ghost" text="Cancel" />
            <ButtonColumn label="Destructive" variant="destructive" text="Delete project" />
          </div>
        </Section>

        <Section title="Input and select" kind="Input: Server inside a client form · Select: Client">
          <div className="grid grid-cols-4 gap-4">
            <TextField label="Email" placeholder="you@example.com" hint="Default" />
            <TextField label="Email" defaultValue="rence@" hint="Focused" className="[&_input]:[outline-style:solid] [&_input]:outline-2 [&_input]:outline-offset-2 [&_input]:outline-focus-ring" />
            <TextField label="Email" defaultValue="rence@gmail" error="Add the full address, like name@example.com." />
            <TextField label="Password" type="password" defaultValue="lemontree42" success="Long enough. You're set." />
          </div>
          <div className="grid grid-cols-4 items-start gap-4">
            <Select label="Project" defaultValue="web" hint="Closed" options={[{ value: "web", label: "Website refresh" }, { value: "es", label: "Spanish, A2 level" }, { value: "move", label: "Move flat" }]} />
            <Select label="Project (open it)" defaultValue="web" hint="Open: click" options={[{ value: "web", label: "Website refresh" }, { value: "es", label: "Spanish, A2 level" }, { value: "move", label: "Move flat" }]} />
            <div className="col-span-2 flex flex-col gap-1.5">
              <span className="font-body text-sm font-bold leading-5">Inline alert</span>
              <InlineAlert tone="error">That email and password don&apos;t match. Check for a typo, or reset your password.</InlineAlert>
              <InlineAlert tone="success">Changes saved.</InlineAlert>
            </div>
          </div>
        </Section>

        <Section title="Card, badge, avatar, progress" kind="Server · Avatar is Client (Radix)">
          <div className="grid grid-cols-3 gap-6">
            <Card as="article" className="flex flex-col gap-3.5 p-5">
              <div className="flex items-center justify-between">
                <h4 className="font-btn text-base font-semibold leading-[22px]">Website refresh</h4>
                <Badge>7 open</Badge>
              </div>
              <ProgressBar value={58} label="Website refresh progress" />
              <p className="font-body text-sm leading-5 text-secondary">7 of 12 done · next: Write the About page</p>
            </Card>
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center gap-4">
                <Badge>Neutral</Badge>
                <Badge tone="accent">Today</Badge>
                <Badge tone="done">Done</Badge>
                <Badge tone="overdue">Was due Tue</Badge>
              </div>
              <Cap>Overdue uses the neutral badge with a clock. No red.</Cap>
              <div className="flex flex-wrap items-center gap-4">
                <Avatar name="Rence Divina" size="lg" />
                <Avatar name="Rence Divina" />
                <Avatar name="Rence Divina" size="sm" />
              </div>
            </div>
            <div className="flex flex-col gap-3.5">
              <Cap>Progress · bar</Cap>
              <ProgressBar value={35} label="Example progress" />
              <Cap>Progress · daily segments (one per task)</Cap>
              <DailySegments done={4} total={5} />
              <Cap>Always paired with a text value, so the fill is never the only signal.</Cap>
            </div>
          </div>
        </Section>

        <Section title="Tabs, nav item, switch, radio card" kind="Client">
          <div className="grid grid-cols-4 items-start gap-4">
            <div className="flex flex-col gap-3">
              <Cap>Tabs</Cap>
              <Tabs label="Project status" value={tab} onValueChange={setTab} items={[{ value: "active", label: "Active" }, { value: "finished", label: "Finished" }, { value: "archived", label: "Archived" }]} />
            </div>
            <div className="flex flex-col gap-1">
              <Cap>Nav item</Cap>
              <NavItem href="#today" label="Today" icon={<CalendarCheck />} />
              <NavItem href="#projects" label="Projects" icon={<Folder />} active />
              <NavItem href="#notifications" label="Notifications" icon={<Bell />} count={3} countLabel="3 unread" className={RING} />
            </div>
            <div className="flex flex-col gap-3">
              <Cap>Switch</Cap>
              <span className="flex items-center gap-3"><Switch checked={daily} onCheckedChange={setDaily} label="Daily summary" />{daily ? "On" : "Off"}</span>
              <span className="flex items-center gap-3"><Switch checked={weekly} onCheckedChange={setWeekly} label="Weekly email" />{weekly ? "On" : "Off"}</span>
              <Cap>Checkbox (R2)</Cap>
              <Checkbox label="Remember me" />
              <Checkbox label="Remember me" defaultChecked />
            </div>
            <div className="flex flex-col gap-3">
              <Cap>Radio card</Cap>
              <RadioCards name={`look-${key}`} legend="Theme" value={look} onValueChange={setLook} options={[{ value: "light", label: "Light", icon: <Sun /> }, { value: "system", label: "System", icon: <Monitor /> }]} />
            </div>
          </div>
        </Section>

        <Section title="Dialog, sheet, toast" kind="Client · elevation 2 with scrim, toast elevation 1">
          <div className="grid grid-cols-3 items-start gap-6">
            <div className="grid place-items-center rounded-card bg-scrim px-5 py-8">
              <Card role="presentation" className="flex w-full flex-col gap-3 p-6 shadow-overlay">
                <h4 className="font-heading text-xl leading-[26px] tracking-[-.01em] [font-weight:var(--w-heading)]">Delete &quot;Website refresh&quot;?</h4>
                <p className="font-body text-sm leading-5 text-secondary">This removes the project and its 12 tasks. You can&apos;t undo it.</p>
                <div className="mt-2 flex justify-end gap-2">
                  <Button variant="ghost">Keep it</Button>
                  <Button variant="destructive" onClick={() => setDialog(true)}>Delete project</Button>
                </div>
              </Card>
            </div>
            <div className="relative h-[300px] overflow-hidden rounded-card bg-scrim">
              <div className="absolute inset-y-0 left-0 right-16 flex flex-col gap-1 bg-surface-raised p-3 shadow-overlay">
                <div className="flex items-center justify-between">
                  <span className="pl-2 font-btn text-[19px] font-semibold leading-none">Menu</span>
                  <Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setSheet(true)}><X aria-hidden="true" /></Button>
                </div>
                <NavItem href="#today" label="Today" icon={null} className="[&>span:first-child]:hidden" />
                <NavItem href="#projects" label="Projects" icon={null} active className="[&>span:first-child]:hidden" />
                <NavItem href="#notifications" label="Notifications" icon={null} className="[&>span:first-child]:hidden" />
                <NavItem href="#settings" label="Settings" icon={null} className="[&>span:first-child]:hidden" />
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <ToastView toast={{ title: "Theme set to Dark.", tone: "success", action: { label: "Undo", onAction: () => {} } }} />
              <ToastView toast={{ title: "Couldn't save. You seem to be offline, so we'll keep your change here until you reconnect.", tone: "error", action: { label: "Retry", onAction: () => {} } }} />
              <Cap>Toasts sit bottom-right on desktop, bottom-centre above safe area on mobile, 5s, pause on hover.</Cap>
              <Button variant="secondary" size="sm" onClick={() => setLive(true)}>Open the live dialog and sheet</Button>
            </div>
          </div>
        </Section>

        <Section title="Menu (R3, not drawn)" kind="Client · Radix dropdown menu · the account menu's look">
          <div className="flex items-center gap-4">
            <Menu trigger={<Button variant="ghost" size="icon" aria-label="Project options"><Ellipsis aria-hidden="true" /></Button>}>
              <MenuItem onSelect={() => {}}>Edit details</MenuItem>
              <MenuItem onSelect={() => {}}>Mark as finished</MenuItem>
              <MenuSeparator />
              <MenuItem destructive onSelect={() => {}}>Delete project</MenuItem>
            </Menu>
            <Button variant="text">Show 4 more</Button>
          </div>
        </Section>

        <Section title="Empty state and reserved slot" kind="Server">
          <div className="grid grid-cols-2 items-start gap-8">
            <EmptyState
              headingLevel={4}
              icon={<Folder />}
              title="No projects yet"
              body="A project is a name and a short list. Start with something you're already in the middle of, like a move or a course."
              action={<Button><Plus aria-hidden="true" />New project</Button>}
            />
            <p className="max-w-[46ch] font-body text-sm leading-5 text-secondary">Reserved slots (Search · Ctrl K, Pro plan, Shop) render nothing in v1, as board 02 says, so they are not drawn here.</p>
          </div>
        </Section>

        <Section title="The done moment" kind="Client · Framer Motion · reduced-motion safe">
          <div className="grid grid-cols-4 gap-4">
            <TaskCard stage={1} />
            <TaskCard stage={2} />
            <TaskCard stage={3} />
            <TaskCard stage={4} />
          </div>
          <div className="grid grid-cols-4 gap-4">
            <Cap>1 · Open. Outline check, 44px hit area.</Cap>
            <Cap>2 · 0 to 120ms. Check fills, tick draws in 200ms.</Cap>
            <Cap>3 · 120 to 440ms. Six amber dots move 8px out and fade. Skipped with reduced motion.</Cap>
            <Cap>4 · Settled. Title fades to secondary with a strike. Daily total ticks up. Undo for 5s.</Cap>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-8">
            <DaySummary day="Sunday 8 November" focused="2 h 05 min focused" big="4 of 5 done" done={4} total={5} line="Good day. One still open: Book the dentist for Thursday."
              actions={<div className="flex flex-wrap gap-2"><Button variant="secondary">Move to tomorrow</Button><Button variant="ghost">Leave it on today</Button></div>} />
            <DaySummary day="Saturday 7 November" focused="1 h 40 min focused" big="All 3 done" done={3} total={3} line="That's everything you planned. The rest of the day is yours."
              actions={<Cap>Daily summary · all-done state. No confetti, no streak pressure.</Cap>} />
          </div>
        </Section>
      </div>

      <ConfirmDialog open={dialog} onOpenChange={setDialog} title={'Delete "Website refresh"?'} body="This removes the project and its 12 tasks. You can't undo it." confirmLabel="Delete project" onConfirm={() => setDialog(false)} />
      <Sheet open={sheet || live} onOpenChange={(o) => { setSheet(o); setLive(o); }} label="Menu" header={<span className="pl-2 font-btn text-[19px] font-semibold leading-none">Menu</span>}>
        <NavItem href="#today" label="Today" icon={<CalendarCheck />} />
        <NavItem href="#projects" label="Projects" icon={<Folder />} active />
        <NavItem href="#notifications" label="Notifications" icon={<Bell />} count={3} countLabel="3 unread" />
        <NavItem href="#settings" label="Settings" icon={<Settings2 />} />
      </Sheet>
    </div>
  );
}

const ALL: { theme: AppTheme; mode: "light" | "dark" }[] = [
  { theme: "calm", mode: "light" }, { theme: "calm", mode: "dark" },
  { theme: "classic", mode: "light" }, { theme: "classic", mode: "dark" },
  { theme: "field", mode: "light" }, { theme: "field", mode: "dark" },
];

export default function KitGallery({ only }: { only?: string }) {
  const frames = only ? ALL.filter((f) => `${f.theme}-${f.mode}` === only) : ALL;
  return (
    <main className="min-h-screen overflow-x-auto bg-surface-sunken p-20">
      <nav aria-label="Frames" className="mb-8 flex flex-wrap gap-2 font-body text-sm">
        <a className="text-accent-text underline" href="/dev/kit">All</a>
        {ALL.map((f) => (
          <a key={`${f.theme}-${f.mode}`} className="text-accent-text underline" href={`/dev/kit?only=${f.theme}-${f.mode}`}>{f.theme} · {f.mode}</a>
        ))}
      </nav>
      <div className="flex flex-col gap-20">
        {frames.map((f) => <Frame key={`${f.theme}-${f.mode}`} theme={f.theme} mode={f.mode} />)}
      </div>
    </main>
  );
}
