import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/commentRequests", () => ({ getTaskComments: vi.fn(), addTaskComment: vi.fn() }));

import * as api from "@/app/api/commentRequests";
import contract from "@/app/contracts/api-contract.json";
import timelineFixture from "@/app/contracts/__fixtures__/task-comments.json";
import commentFixture from "@/app/contracts/__fixtures__/task-comment.json";
import { COMMENT_FILTERS, COMMENT_MAX, COMMENT_PAGE, COMMENT_PAGE_MAX, COMMENT_SCOPES } from "@/app/contracts/enums";
import { TaskCommentSchema, TaskTimelineSchema, type CommentPerson, type CommentSummary, type TaskActivity, type TaskComment, type TaskTimeline } from "@/app/contracts/responses";
import { commentCount, commentLine, textParts } from "../commentLine";
import { outbox, readUnsent, type UnsentComment } from "../commentOutbox";
import {
  COMMENT_TIMING,
  activityTime,
  activityWords,
  applyRead,
  backspaceMention,
  commentHref,
  dayHeading,
  dayOnlyText,
  emptyText,
  insertMention,
  matchPeople,
  mentionQuery,
  mentionedIds,
  timeline,
  whereText,
} from "../comments";
import { notificationHref } from "../notificationRoutes";
import { COMMENTS_SSE_EVENT } from "../notificationStream";
import { qk } from "../query/keys";
import { sendComment, timelineSpec, trimmedTo, withComment, withEarlier, withoutComment } from "../query/comments";
import { failResult, okResult, testClient } from "../query/__tests__/helpers";

const TZ = "UTC";
const now = new Date("2027-01-06T12:00:00.000Z"); // a Wednesday
const ME = "me";
const ANA: CommentPerson = { user_id: "ana", username: "Ana", role: "owner" };
const SAM: CommentPerson = { user_id: "sam", username: "Sam", role: "member" };
const ANABEL: CommentPerson = { user_id: "anabel", username: "Anabel", role: "member" };
const I: CommentPerson = { user_id: ME, username: "Lee", role: "member" };
const at = (day: number, h = 9) => `2027-01-0${day}T0${h}:00:00.000Z`;

const comment = (id: string, created_at: string, p: Partial<TaskComment> = {}): TaskComment => ({
  id, user_id: "sam", username: "Sam", body: id, mentions: [], created_at, edited_at: null, previous_body: null, day_only: false, private: false, unread: false, files: [], ...p,
});
const act = (id: string, created_at: string, p: Partial<TaskActivity> = {}): TaskActivity => ({ id, kind: "status", user_id: "sam", username: "Sam", from: "Pending", to: "Complete", created_at, ...p });
const words = (p: Partial<TaskActivity>) => activityWords(act("a", at(5), p), ME, now, TZ)?.map((w) => w.text).join("");

describe("FEAT-29 contract", () => {
  it("the limits, the filters and the live event are the server's", () => {
    const c = contract.comments;
    expect([COMMENT_MAX, COMMENT_PAGE, COMMENT_PAGE_MAX]).toEqual([c.bodyMax, c.pageSize, c.pageMax]);
    expect([[...COMMENT_FILTERS], [...COMMENT_SCOPES]]).toEqual([c.filters, c.scopes]);
    expect(COMMENTS_SSE_EVENT).toBe(c.sseEventType);
    // Undo stays on screen for less time than the server allows it.
    expect(COMMENT_TIMING.undoMs).toBeLessThan(c.undoMinutes * 60_000);
  });

  it("the real answers parse, and every kind of history line has words", () => {
    expect(TaskTimelineSchema.parse(timelineFixture.data).comments).toHaveLength(1);
    expect(TaskCommentSchema.parse(commentFixture.data).id).toBeTruthy();
    for (const kind of contract.comments.activityKinds) expect(words({ kind, from: null, to: null }), kind).toBeTruthy();
    expect(words({ kind: "something-newer" })).toBeUndefined();
  });
});

describe("FEAT-29 text", () => {
  it("names people once, whole and never inside an address; longer names win", () => {
    const who = [ANA, ANABEL, I];
    const say = (s: string) => textParts(s, who, ME).map((p) => `${p.kind[0]}:${p.text}`);
    expect(say("@Anabel and @ana, mail a@Ana.com")).toEqual(["m:@Anabel", "t: and ", "m:@Ana", "t:, mail a@Ana.com"]);
    expect(say("@Lee ready?")).toEqual(["m:@You", "t: ready?"]);
    expect(say("@Anastasia")).toEqual(["t:@Anastasia"]);
  });

  it("only http links become links, without the full stop after them", () => {
    const parts = textParts("See https://a.example/x?y=1. Not javascript:alert(1)", [], ME);
    expect(parts[1]).toEqual({ kind: "link", text: "https://a.example/x?y=1", href: "https://a.example/x?y=1" });
    expect(parts.filter((p) => p.kind === "link")).toHaveLength(1);
  });

  it("the line under a task: who, one line of words, what is new", () => {
    const c: CommentSummary = { count: 4, unread: 2, last: { id: "c", user_id: "ana", username: "Ana", body: "@Lee ready\nFriday?", mentions: [I], created_at: at(5), files: 0 } };
    expect(commentLine({ ...c, last: { ...c.last, body: "", files: 2 } }, ME, "Pricing").text).toBe("Added 2 files");
    expect(commentLine(c, ME, "Pricing")).toEqual({
      name: "Ana", text: "@You ready Friday?", unread: true, more: 1,
      label: "Comments on Pricing: 4 comments, 2 new. Ana: @You ready Friday?",
    });
    expect(commentLine({ ...c, unread: 0, last: { ...c.last, user_id: ME } }, ME, "P")).toMatchObject({ name: "You", unread: false, more: 0 });
    expect([commentCount(c), commentCount({ count: 1, unread: 0 })]).toEqual(["4 · 2 new", "1"]);
  });

  it("where it is and who reads it", () => {
    expect(whereText("Launch", [ANA, I, SAM], ME)).toBe("Launch · shared with Ana and Sam");
    expect(whereText("Home", [I], ME)).toBe("Home · only you");
    expect(whereText(null, [], ME)).toBe("Only you");
    expect(emptyText([ANA, I, SAM], ME)).toBe("Ask a question or post an update here. Type @ to bring in Ana or Sam.");
  });

  it("days and times", () => {
    expect(["2027-01-06", "2027-01-05", "2027-01-04", "2026-12-20"].map((d) => dayHeading(`${d}T09:00:00Z`, now, TZ))).toEqual(["Today", "Yesterday", "Monday", "Sun, Dec 20, 2026"]);
    expect([at(6), at(4), "2026-12-20T09:00:00Z"].map((d) => activityTime(d, now, TZ))).toEqual(["09:00", "Mon", "Dec 20, 2026"]);
    expect(dayOnlyText("2026-12-31")).toBe("Dec 31 only");
  });

  it("history in words", () => {
    expect(words({ kind: "created", user_id: ME })).toBe("You created this");
    expect(words({ kind: "due", from: at(1), to: "2027-01-08T09:00:00.000Z" })).toBe("Sam moved due date to Fri, Jan 8");
    expect(words({ kind: "due", to: null })).toBe("Sam removed the due date");
    // FEAT-33
    const dates = { start: "2027-01-04T09:00:00.000Z", due: "2027-01-08T09:00:00.000Z" };
    expect(words({ kind: "dates", to: dates })).toBe("Sam set this for Mon, Jan 4 – Fri, Jan 8");
    expect(words({ kind: "dates", from: dates, to: { ...dates, start: null } })).toBe("Sam removed the start day; due Fri, Jan 8");
    expect(words({ kind: "dates", from: dates, to: null })).toBe("Sam removed the dates");
    expect(words({ kind: "assignee", to: { user_id: ME, username: "Lee" } })).toBe("Sam assigned this to you");
    expect(words({ kind: "assignee", to: { user_id: "sam", username: "Sam" } })).toBe("Sam took this on");
    expect(words({ kind: "project", to: { project_id: null, title: null } })).toBe("Sam moved this to another project");
    expect(words({ kind: "repeat", from: null, to: "FREQ=DAILY" })).toBe("Sam set this to repeat every day");
    expect(words({ kind: "description", to: {} })).toBe("Sam edited the description");
    expect(words({ kind: "check", user_id: ME, from: { text: "New **shots**", checked: false }, to: { text: "New **shots**", checked: true } })).toBe("You checked New shots");
    expect(words({ kind: "check", to: { text: "Link", checked: false } })).toBe("Sam unchecked Link");
    expect(words({ kind: "created", user_id: null, username: null })).toBe("Someone created this");
  });
});

describe("FEAT-29 the timeline", () => {
  const base = { earlier: 0, filter: "all", expanded: false, firstNew: null, newCount: 0, me: ME, now, tz: TZ } as const;
  const shape = (p: Partial<Parameters<typeof timeline>[0]>) =>
    timeline({ ...base, comments: [], activity: [], ...p }).map((e) => (e.type === "comment" || e.type === "activity" ? e.item.id : e.type === "day" ? `[${e.label}]` : `${e.type}:${e.count}`));

  const activity = [act("a1", at(3)), act("a2", at(4, 1)), act("a3", at(5, 9))];
  const comments = [comment("c1", at(4, 2)), comment("c2", at(5, 8)), comment("c3", at(6))];

  it("one order, a line per day, and what came before the first comment folded", () => {
    expect(shape({ comments, activity })).toEqual(["changes:2", "[Monday]", "c1", "[Yesterday]", "c2", "a3", "[Today]", "c3"]);
    expect(shape({ comments, activity, expanded: true })).toEqual(["changes:2", "[Sunday]", "a1", "[Monday]", "a2", "c1", "[Yesterday]", "c2", "a3", "[Today]", "c3"]);
  });

  it("history alone is not folded, and one line isn't either", () => {
    expect(shape({ activity })).toEqual(["[Sunday]", "a1", "[Monday]", "a2", "[Yesterday]", "a3"]);
    expect(shape({ comments, activity: activity.slice(0, 1) })[1]).toBe("a1");
  });

  it("with comments still to load, older history waits for them", () => {
    expect(shape({ comments: comments.slice(1), activity, earlier: 1 })).toEqual(["[Yesterday]", "c2", "a3", "[Today]", "c3"]);
  });

  it("the new line sits above the first new one; Comments only hides the history", () => {
    expect(shape({ comments, activity, firstNew: "c2", newCount: 2, filter: "comments" })).toEqual(["[Monday]", "c1", "[Yesterday]", "new:2", "c2", "[Today]", "c3"]);
  });
});

describe("FEAT-29 writing", () => {
  it("@ opens at a word's start and closes at a space", () => {
    expect(mentionQuery("Hi @sa", 6)).toEqual({ start: 3, q: "sa" });
    expect(mentionQuery("@", 1)).toEqual({ start: 0, q: "" });
    expect(mentionQuery("mail a@sam", 10)).toBeNull();
    expect(mentionQuery("@sam ", 5)).toBeNull();
    expect(matchPeople([ANA, SAM, ANABEL], "a").map((p) => p.username)).toEqual(["Ana", "Anabel", "Sam"]);
  });

  it("picking puts the name and a space; Backspace takes the whole name away", () => {
    expect(insertMention("Hi @sa now", 6, 3, "Sam")).toEqual({ text: "Hi @Sam now", caret: 8 });
    expect(backspaceMention("Hi @Anabel", 10, [ANA, ANABEL])).toEqual({ text: "Hi ", caret: 3 });
    expect(backspaceMention("Hi @Anab", 8, [ANA, ANABEL])).toBeNull();
    expect(backspaceMention("x@Ana", 5, [ANA])).toBeNull();
    expect(mentionedIds("@sam and @Ana", [ANA, SAM, ANABEL])).toEqual(["ana", "sam"]);
  });
});

describe("FEAT-29 links", () => {
  const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
  it("a copied link, and a notification's, lead to the comment; anything else doesn't", () => {
    const href = commentHref("PRJ-1", "t1", ID);
    expect(href).toBe(`/projects/PRJ-1?task=t1&comment=${ID}`);
    expect(notificationHref({ type: "mention", actionTarget: href })).toBe(href);
    for (const bad of [`//evil.example?task=t1&comment=${ID}`, `/projects/PRJ-1?task=t1&comment=${ID}&x=1`, `/projects/../x?task=t1&comment=${ID}`, "/projects/PRJ-1?task=t1&x=1"])
      expect(notificationHref({ type: "comment", actionTarget: bad }), bad).toBeNull();
  });

  it("logging out removes drafts and comments not sent", () => {
    expect(readFileSync("src/lib/logOut.ts", "utf8")).toContain('"gid:comments:"');
  });
});

describe("FEAT-29 the query layer", () => {
  const U = "u1";
  const tl = (comments: TaskComment[], earlier = 0): TaskTimeline => ({
    task: { task_id: "t1", title: "T", project_id: "P", project_title: "Launch", template_id: null, occurrence_date: null, people: [ANA, I] },
    filter: "all", total: comments.length + earlier, earlier, comments, activity: [],
  });
  const c = [1, 2, 3, 4, 5, 6].map((d) => comment(`c${d}`, at(d)));
  beforeEach(() => vi.clearAllMocks());

  it("an older page goes in front; a comment is added once, in its place, and taken out", () => {
    expect(withEarlier(tl(c.slice(3), 3), tl(c.slice(1, 4), 1))).toMatchObject({ earlier: 1, comments: c.slice(1) });
    const added = withComment(tl([c[0], c[2]]), c[1])!;
    expect([added.comments.map((x) => x.id), added.total]).toEqual([["c1", "c2", "c3"], 3]);
    expect(withComment(added, { ...c[1], body: "new" })).toMatchObject({ total: 3 });
    expect(withoutComment(added, "c2")).toMatchObject({ total: 2 });
    expect(trimmedTo(tl(c, 1), c[2])).toMatchObject({ earlier: 3, comments: c.slice(2) });
  });

  it("reading again keeps what was loaded, page by page", async () => {
    const qc = testClient();
    qc.setQueryData(qk.comments(U, "t1"), tl(c.slice(1, 4), 1));
    vi.mocked(api.getTaskComments)
      .mockResolvedValueOnce(okResult(tl(c.slice(3), 3)) as never)
      .mockResolvedValueOnce(okResult(tl(c.slice(0, 3))) as never);
    const t = await timelineSpec(qc, U, "t1").queryFn({ signal: new AbortController().signal });
    expect(t).toMatchObject({ earlier: 1, comments: c.slice(1) });
    expect(vi.mocked(api.getTaskComments).mock.calls.map((x) => x[1])).toEqual([{ around: "c2" }, { before: "c4", limit: COMMENT_PAGE_MAX }]);
  });

  it("opening a task clears its rows' new count, on every copy of a repeating one", () => {
    const sum = { count: 2, unread: 1, last: { id: "c", user_id: "ana", username: "Ana", body: "x", mentions: [], created_at: at(5), files: 0 } };
    const rows = [{ task_id: "t1", template_id: "R", comments: sum }, { task_id: "t2", template_id: "R", comments: sum }, { task_id: "t3", comments: sum }];
    expect(applyRead(rows, "t1", "R")!.map((r) => r.comments.unread)).toEqual([0, 0, 1]);
    const same = [{ task_id: "t9", comments: null }];
    expect(applyRead(same, "t1", null)).toBe(same);
  });

  it("a failed send stays as Not sent with the same id; sending again puts it in the timeline", async () => {
    const qc = testClient();
    qc.setQueryData(qk.comments(U, "t1"), tl([c[0]]));
    const item: UnsentComment = { id: "c2", taskId: "t1", body: "hi", mentions: [], created_at: at(2), state: "sending" };
    vi.mocked(api.addTaskComment).mockResolvedValueOnce(failResult("network") as never);
    await sendComment(qc, U, item);
    expect(outbox.all(U)).toMatchObject([{ id: "c2", state: "failed" }]);
    vi.mocked(api.addTaskComment).mockResolvedValueOnce(okResult(c[1]) as never);
    await sendComment(qc, U, outbox.all(U)[0]);
    expect(outbox.all(U)).toEqual([]);
    expect(qc.getQueryData<TaskTimeline>(qk.comments(U, "t1"))?.comments.map((x) => x.id)).toEqual(["c1", "c2"]);
    expect(vi.mocked(api.addTaskComment).mock.calls.map((x) => x[1].id)).toEqual(["c2", "c2"]);
  });

  it("what was on its way when the page closed is Not sent; rubbish is dropped", () => {
    const item = { id: "a", taskId: "t", body: "b", mentions: [], created_at: at(1), state: "sending" };
    expect(readUnsent(JSON.stringify([item, { id: 1 }, null]))).toEqual([{ ...item, state: "failed" }]);
    expect([readUnsent("{"), readUnsent(null), readUnsent("{}")]).toEqual([[], [], []]);
  });
});
