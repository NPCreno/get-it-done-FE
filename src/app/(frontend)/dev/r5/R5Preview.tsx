"use client";
import { useRef, useState, type ReactNode } from "react";
import InputBox from "@/app/components/inputBox";
import TaskModal from "@/app/components/modals/taskModal";
import { DescriptionField } from "@/app/components/richText/DescriptionField";
import type { DescriptionHandle } from "@/app/components/richText/useDescription";
import { CalendarTodayContext } from "@/app/components/datePicker";
import { Switch } from "@/app/components/ui/controls";
import { fieldLabelClasses } from "@/app/components/ui/field";
import { TASK_FIELD_COPY as F } from "@/app/components/fields/taskDialog";
import { FIELD_LABEL } from "@/app/components/fields/fieldRules";
import { RepeatField } from "@/app/components/repeating/RepeatField";
import { newDraft, planRepeat } from "@/lib/repeatDraft";
import { localDate } from "@/lib/repeating";
import type { IProject } from "@/app/interface/IProject";

/*
 * R5 /dev/r5: board 14's frames with the board's data, for the side-by-side check. Development only
 * (page.dev.tsx). "Today" is the board's Monday 16 Nov 2026. The captions under the kit's fields are the
 * board's annotations, drawn here only so the frame lines up with the board.
 */

const TODAY = new Date(2026, 10, 16, 12, 0);
const DUE = new Date(2026, 10, 18, 17, 0).toISOString();
// Board 14's project dots (they are project data, not theme colours).
const BOARD_PROJECTS = [
  { title: "Website refresh", color: "rgb(33 158 188)" },
  { title: "Move flat", color: "rgb(255 122 37)" },
  { title: "Spanish, A2 level", color: "rgb(83 216 106)" },
].map((p, i) => ({ ...p, project_id: `PRJ-${i + 1}` })) as unknown as IProject[];

type Page = "kit" | "empty" | "recurring" | "errors";

const Cap = ({ children }: { children: ReactNode }) => <span className="font-body text-sm leading-5 text-secondary">{children}</span>;
const Cell = ({ k, children }: { k: string; children: ReactNode }) => (
  <div data-k={k} className="flex min-w-0 flex-col gap-1.5">
    {children}
  </div>
);
const Section = ({ children }: { children: ReactNode }) => (
  <section className="flex flex-col gap-4 border-t border-border py-7">
    <div className="grid grid-cols-2 items-start gap-x-6 gap-y-7">{children}</div>
  </section>
);

function Kit() {
  const noop = () => undefined;
  return (
    <div data-frame="kit" className="w-[720px] bg-surface px-10 pb-5 pt-9 font-body text-base leading-6 text-primary">
      <div className="flex flex-col gap-2 pb-6">
        <p className="text-sm font-bold leading-5 text-secondary">Rebuilt from inputBox.tsx, dropdown.tsx, datePickerWithTime.tsx, weekdaySelector.tsx</p>
        <h2 className="font-heading text-[30px] leading-9 tracking-[-.015em] [font-weight:var(--w-heading)]">Task creator fields</h2>
        <p className="max-w-[60ch] text-secondary">
          Same props and the same eight InputBox types. Controls go from 40 to 44px, labels sit above, optional fields say so, and errors get an icon as well as colour.
        </p>
      </div>
      <Section>
        <Cell k="k1">
          <InputBox label="Task title" placeholder="Enter task title" value={{ name: "" }} onChange={noop} />
          <Cap>type=&quot;text&quot; · default</Cap>
        </Cell>
        <Cell k="k2">
          <InputBox label="Task title" placeholder="Enter task title" value={{ name: "Write the About page dr" }} onChange={noop} />
          <Cap>Focused · 2px focus ring</Cap>
        </Cell>
        <Cell k="k3">
          <InputBox label="Task title" placeholder="Enter task title" value={{ name: "W" }} onChange={noop} error="Use at least 2 characters." />
        </Cell>
        <Cell k="k4">
          <InputBox type="textarea" label="Description (optional)" placeholder="Add any details you'll want later" value={{ name: "" }} onChange={noop} />
          <Cap>type=&quot;textarea&quot; · resizes 76 to 200px</Cap>
        </Cell>
      </Section>
      <Section>
        <Cell k="k5">
          <InputBox type="dropdown" label="Priority" placeholder="Select priority" value={{ name: "" }} dropdownptions={[{ name: "Low" }, { name: "Medium" }, { name: "High" }]} />
          <Cap>type=&quot;dropdown&quot; · priority shown by flag weight, not red</Cap>
        </Cell>
        <Cell k="k6">
          <InputBox
            type="dropdown"
            label="Project (optional)"
            placeholder="Select project"
            value={{ name: "Website refresh", color: BOARD_PROJECTS[0].color, project_id: "PRJ-1" }}
            dropdownptions={BOARD_PROJECTS.map((p) => ({ name: p.title, color: p.color, project_id: p.project_id }))}
          />
          <Cap>Project colour dot comes from project.color</Cap>
        </Cell>
        <Cell k="k7">
          <InputBox type="dropdown" label="Status" placeholder="Select status" value={{ name: "Pending" }} dropdownptions={[{ name: "Pending" }, { name: "Complete" }]} />
          <Cap>Options: Pending, Complete</Cap>
        </Cell>
        <Cell k="k8">
          <InputBox type="dropdown" label="Project" placeholder="Select project" value={{ name: "Website refresh", color: BOARD_PROJECTS[0].color }} dropdownptions={[]} disabled />
          <Cap>Disabled · preselectedProject</Cap>
        </Cell>
      </Section>
      <Section>
        <Cell k="k9">
          <InputBox type="datewithtime" label="Due date (optional)" placeholder="Select date and time" value={{ name: DUE }} onChange={noop} />
          <Cap>type=&quot;datewithtime&quot; · popover opens below, never off-screen</Cap>
        </Cell>
        <div className="flex flex-col gap-6">
          <Cell k="k12">
            <span className={FIELD_LABEL}>Recurring</span>
            <div className="flex items-center gap-4">
              <Switch checked={false} onCheckedChange={noop} label="Repeat this task" />
              <Switch checked onCheckedChange={noop} label="Repeat this task" />
              <Switch checked onCheckedChange={noop} label="Repeat this task" />
            </div>
            <Cap>Replaces the centred &quot;Recurring&quot; text button. Same isRecurring boolean.</Cap>
          </Cell>
        </div>
      </Section>
    </div>
  );
}

type Values = Parameters<typeof TaskModal>[0]["formik"]["values"];
const EMPTY: Values = {
  title: "", description: "", priority: "", project: "", project_id: "", project_title: "", project_color: "", status: "",
  due_date: null, repeat: newDraft("never", "2026-11-16"), assignee_id: "",
};
const FILLED: Values = {
  ...EMPTY,
  title: "Write the About page draft",
  description: "Three sections: who we are, what we do, how to reach us.",
  priority: "High",
  project_id: "PRJ-1",
  project_title: "Website refresh",
  project_color: BOARD_PROJECTS[0].color,
  status: "Pending",
  due_date: DUE,
  repeat: { ...newDraft("custom", "2026-11-18"), weekdays: [1, 3, 5] },
};

function DialogFrame({ page }: { page: Exclude<Page, "kit"> }) {
  const [values, setValues] = useState<Values>(page === "recurring" ? FILLED : EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>(
    page === "errors" ? { title: "Give the task a title.", priority: "Pick a priority.", status: "Pick a status." } : {}
  );
  const description = useRef<DescriptionHandle>(null);
  const today = "2026-11-16";
  const due = values.due_date ? localDate(new Date(values.due_date)) : null;
  return (
    <TaskModal
      onClose={() => undefined}
      formik={{
        values,
        errors,
        setFieldValue: (f, v) => setValues((s) => ({ ...s, [f]: v })),
        handleChange: () => undefined,
        setFieldError: (f, m) => setErrors((s) => ({ ...s, [f]: m })),
      }}
      handleCreateTask={async () => setErrors({ ...errors })}
      handleUpdateTask={async () => undefined}
      repeatField={
        <RepeatField
          draft={values.repeat}
          onChange={(repeat) => setValues((s) => ({ ...s, repeat }))}
          plan={planRepeat(values.repeat, due, today)}
          due={due}
          today={today}
        />
      }
      project={BOARD_PROJECTS}
      description={description}
      descriptionField={
        <DescriptionField
          ref={description}
          label="Description"
          heading={<span className={fieldLabelClasses}>Description</span>}
          empty={F.description.empty}
          placeholder={F.description.placeholder}
          fold={4}
          text={values.description}
          onChange={(t) => setValues((s) => ({ ...s, description: t }))}
        />
      }
    />
  );
}

export default function R5Preview({ page }: { page: Page }) {
  return (
    <CalendarTodayContext.Provider value={TODAY}>
      <main className="min-h-screen bg-surface font-body text-primary">{page === "kit" ? <Kit /> : <DialogFrame page={page} />}</main>
    </CalendarTodayContext.Provider>
  );
}
