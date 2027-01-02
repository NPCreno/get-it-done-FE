import { describe, expect, it } from "vitest";
import type { LinkedTask, LinkSummary } from "@/app/contracts/linkRows";
import { orderChoices } from "@/app/components/bulk/orderChoices";
import type { ITask } from "@/app/interface/ITask";
import { cardName, chainOf, dayAfter, doneQuestion, dropVerdict, dueTooEarly, edgesOf, isReady, linkLine, linkTag, namesOf, reachOf, type LinkEdge } from "../links";
import { takeLinksJobs } from "../linksPanel";
import { notificationHref } from "../notificationRoutes";

const now = new Date("2027-01-04T12:00:00Z");
const linked = (over: Partial<LinkedTask> = {}): LinkedTask => ({
  id: `l-${over.task_id ?? "a"}`,
  task_id: "a",
  title: "Draft launch post",
  due_date: null,
  project_id: "p1",
  project_title: "Launch",
  done: false,
  trashed: false,
  ...over,
});
const links = (over: Partial<LinkSummary>): LinkSummary => ({ after: [], before: [], ready_at: null, ...over });
const row = (l: LinkSummary | null, over: Partial<ITask> = {}) =>
  ({ task_id: "t", title: "Publish launch post", status: "Pending", project_id: "p1", due_date: null, links: l, ...over }) as ITask;
const say = (t: ITask) => {
  const l = linkLine(t, now);
  return l && `${l.kind}|${l.lead}${l.title}${l.tail}`;
};

describe("the line under a task (FEAT-32)", () => {
  it("says what it waits for, and how many more", () => {
    expect(say(row(null))).toBeNull();
    expect(say(row(links({ after: [linked()] })))).toBe("waiting|Up after: Draft launch post");
    expect(say(row(links({ after: [linked(), linked({ task_id: "b", title: "Get screenshots" })] })))).toBe("waiting|Up after: Draft launch post and 1 more");
  });
  it("names another project, and hides a task I can't open", () => {
    expect(say(row(links({ after: [linked({ title: "Buy paper", project_id: "p2", project_title: "Home" })] })))).toBe("waiting|Up after: Buy paper · Home");
    expect(say(row(links({ after: [linked({ task_id: null, title: null, project_id: null, project_title: null })] })))).toBe("waiting|Up after: a task in another project");
  });
  it("is ready for a day after the last one was done", () => {
    const t = (ready_at: string) => row(links({ after: [linked({ done: true })], ready_at }));
    expect(say(t("2027-01-04T02:00:00Z"))).toBe("ready|Ready to start · Draft launch post is done");
    expect(say(t("2027-01-03T02:00:00Z"))).toBeNull();
    expect(isReady(t("2027-01-04T02:00:00Z"), now)).toBe(true);
  });
  it("a task in the trash blocks nothing", () => {
    const t = row(links({ after: [linked({ title: "Old brief", trashed: true })] }));
    expect(say(t)).toBe("trash|Up after: Old brief · in Trash");
    expect(linkTag(t, now)).toBeNull();
  });
  it("names what comes next, and one done before its blocker", () => {
    expect(say(row(links({ before: [linked({ title: "Publish" })] })))).toBe("next|Next up: Publish");
    expect(say(row(links({ before: [linked({ done: true })] })))).toBeNull();
    expect(say(row(links({ after: [linked()] }), { status: "Complete" }))).toBe("done|Done before Draft launch post");
  });
  it("the card's tag and its name for a screen reader", () => {
    const t = row(links({ after: [linked(), linked({ task_id: "b", title: "Get screenshots" })] }));
    expect(linkTag(t, now)).toEqual({ text: "Waits for 2", ready: false });
    expect(cardName(t)).toBe("Publish launch post, waits for 2 tasks: Draft launch post and Get screenshots");
    expect(cardName(row(null))).toBe("Publish launch post");
  });
});

describe("ticking a waiting task", () => {
  it("asks with the names", () => {
    expect(doneQuestion([linked(), linked({ title: "Get screenshots" })])).toEqual({
      title: "Still up after 2 tasks",
      body: "Draft launch post and Get screenshots aren’t done. Mark this done anyway?",
    });
    expect(doneQuestion([linked({ title: null })]).body).toBe("A task in another project isn’t done. Mark this done anyway?");
    expect(namesOf(["a", "b", "c", "d", "e"].map((title) => linked({ title })))).toBe("a, b, c and 2 more");
  });
});

describe("due before its blocker", () => {
  it("finds the latest one, and the day after it at the same time", () => {
    const l = links({ after: [linked({ due_date: "2027-01-06T09:00:00Z" }), linked({ task_id: "b", title: "B", due_date: "2027-01-07T09:00:00Z" })] });
    expect(dueTooEarly(l, "2027-01-05T09:00:00Z")?.title).toBe("B");
    expect(dueTooEarly(l, "2027-01-08T09:00:00Z")).toBeNull();
    expect(dueTooEarly(l, null)).toBeNull();
    const to = new Date(dayAfter(new Date(2027, 0, 31, 9).toISOString(), new Date(2027, 0, 5, 17, 30).toISOString()));
    expect([to.getMonth(), to.getDate(), to.getHours(), to.getMinutes()]).toEqual([1, 1, 17, 30]);
  });
});

describe("the lines between cards", () => {
  const e = (from: string, to: string): LinkEdge => ({ id: `${from}${to}`, from, to, over: false, early: false });
  const abc = [e("a", "b"), e("b", "c"), e("x", "y")];
  it("draws each link once, dashed when over, marked when due too early", () => {
    const a = row(links({ before: [linked({ id: "1", task_id: "t2", due_date: "2027-01-02T00:00:00Z" })] }), { task_id: "t1", due_date: "2027-01-05T00:00:00Z" });
    const b = row(links({ after: [linked({ id: "1", task_id: "t1" }), linked({ id: "2", task_id: "t3", done: true }), linked({ id: "3", task_id: null }), linked({ id: "4", task_id: "t4", trashed: true })] }), { task_id: "t2" });
    expect(edgesOf([a, b])).toEqual([
      { id: "1", from: "t1", to: "t2", over: false, early: true },
      { id: "2", from: "t3", to: "t2", over: true, early: false },
    ]);
  });
  it("follows a chain both ways", () => {
    expect([...reachOf(abc, "a", "after")].sort()).toEqual(["b", "c"]);
    expect([...chainOf(abc, "b")].sort()).toEqual(["a", "b", "c"]);
  });
  it("won't take a drop that makes a circle", () => {
    expect(dropVerdict(abc, "c", "a")).toBe("loop");
    expect(dropVerdict(abc, "a", "b")).toBe("have");
    expect(dropVerdict(abc, "a", "c")).toBe("ok");
    expect(dropVerdict(abc, "a", "a")).toBeNull();
  });
});

describe("Order on selected tasks", () => {
  it("links them from top to bottom", () => {
    const picked = ["1", "2", "3"].map((task_id) => row(null, { task_id }));
    expect(orderChoices(picked).map((c) => c.key)).toEqual(["line", "after", "before"]);
    orderChoices(picked)[0].onPick();
    expect(takeLinksJobs()).toEqual([{ kind: "add", links: [{ before: "1", after: "2" }, { before: "2", after: "3" }], said: "3 tasks now come one after the other" }]);
  });
  it("removes a shared link once", () => {
    const picked = [row(links({ before: [linked({ id: "x" })] })), row(links({ after: [linked({ id: "x" })] }))];
    orderChoices(picked)
      .find((c) => c.key === "remove")!
      .onPick();
    expect(takeLinksJobs()).toMatchObject([{ kind: "remove", ids: ["x"] }]);
  });
});

it("a ready notification opens its task, and nothing else", () => {
  expect(notificationHref({ type: "ready", actionTarget: "/projects/12?task=ab-1" })).toBe("/projects/12?task=ab-1");
  expect(notificationHref({ type: "ready", actionTarget: "/dashboard?task=ab-1" })).toBe("/dashboard?task=ab-1");
  expect(notificationHref({ type: "ready", actionTarget: "/dashboard?task=../x" })).toBeNull();
});
