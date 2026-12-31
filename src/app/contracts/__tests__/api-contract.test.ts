import { describe, expect, it } from "vitest";
import contract from "../api-contract.json";
import starFixture from "../__fixtures__/task-star.json";
import sortsFixture from "../__fixtures__/task-sorts.json";
import starredFixture from "../__fixtures__/tasks-starred.json";
import { chatSocketUrl, CLOSE_UNAUTHORIZED, parseChatFrame } from "@/lib/chatSocket";
import { CHAT_SSE_EVENT } from "@/lib/notificationStream";
import { formatUnread } from "@/lib/query/chatUnread";
import { CHAT_MESSAGES_PAGE_SIZE } from "../../api/chatRequests";
import { MCP_PATH, mcpServerUrl } from "@/lib/mcpSetup";
import { DEFAULT_EXPIRY } from "../../components/apiTokens/tokenCopy";
import { AUTHORIZE_PARAM_KEYS } from "@/lib/oauthConsent";
import { CONSENT_PATH } from "@/lib/safeNext";
import { OAUTH_DECISIONS, OAuthAuthorizeParamsSchema, SaveSortRequestSchema, SetTaskAssigneeRequestSchema, StarTaskRequestSchema } from "../requests";
import { SORT_DIRS, SORT_FIELDS, SORT_ORDER_MAX, TAGS_PER_TASK, TAG_COLORS, TAG_MATCHES, TAG_NAME_MAX, TAG_NEW_COLORS } from "../enums";
import { TagFilterSchema, TagSchema, TagsSchema, TaskTagsResultSchema } from "../responses";
import { MergeTagRequestSchema, SaveTagFilterRequestSchema, SetTaskTagsRequestSchema, UpdateTagRequestSchema } from "../requests";
import { TableViewSchema } from "../responses";
import {
  TABLE_ALWAYS_SHOWN,
  TABLE_COLUMNS,
  TABLE_DUES,
  TABLE_GROUPS,
  TABLE_PROJECTS_MAX,
  TABLE_SORT_FIELDS,
  TABLE_STATUSES,
  TABLE_WIDTH_MAX,
  TABLE_WIDTH_MIN,
} from "../enums";
import tableViewsFixture from "../__fixtures__/table-views.json";
import tagsFixture from "../__fixtures__/tags.json";
import taskTagsFixture from "../__fixtures__/task-tags.json";
import taggedFixture from "../__fixtures__/tasks-tagged.json";
import { isTagName } from "@/lib/tags";
import { EVERYWHERE_LIST, TODAY_LIST } from "@/lib/taskSort";
import { TASKS_SSE_EVENT } from "@/lib/notificationStream";
import {
  ApiTokenSchema,
  ChatMemberSchema,
  CreatedApiTokenSchema,
  ChatMembersSchema,
  ChatMessageSchema,
  ChatMessagesPageSchema,
  ChatReadSchema,
  ChatUnreadSchema,
  SharedProjectSchema,
  StarResultSchema,
  ListSortSchema,
  StarredTaskSchema,
  OAuthCheckResultSchema,
  OAuthDecisionResultSchema,
  OAuthGrantSchema,
  ProjectTaskSchema,
  TaskListItemSchema,
} from "../responses";
import { API_TOKEN_RULES, LIMITS, PATTERNS } from "../common";
import {
  API_TOKEN_EXPIRY_DAYS,
  API_TOKEN_STATUSES,
  BOOLEAN_STRINGS,
  NEW_TASK_STATUSES,
  NOTIFICATION_TYPES,
  POMODORO_STYLES,
  REPEAT_EVERY,
  TASK_PRIORITIES,
  TASK_STATUSES,
  THEMES,
  WEEKDAYS,
  APP_THEMES,
} from "../enums";

describe("FE literals match the vendored BE contract (src/app/contracts/api-contract.json)", () => {
  it("enums", () => {
    expect([...TASK_PRIORITIES]).toEqual(contract.taskPriorities);
    expect([...TASK_STATUSES]).toEqual(contract.taskStatuses);
    expect([...NEW_TASK_STATUSES]).toEqual(contract.newTaskStatuses);
    expect([...REPEAT_EVERY]).toEqual(contract.repeatEvery);
    expect([...WEEKDAYS]).toEqual(contract.weekdays);
    expect([...THEMES]).toEqual(contract.themes);
    expect([...APP_THEMES]).toEqual(contract.appThemes);
    expect([...POMODORO_STYLES]).toEqual(contract.pomodoroStyles);
    expect([...BOOLEAN_STRINGS]).toEqual(contract.booleanStrings);
    expect([...NOTIFICATION_TYPES]).toEqual(contract.notificationTypes);
  });

  it("limits", () => {
    expect(LIMITS).toEqual(contract.limits);
  });

  it("regex sources", () => {
    expect(PATTERNS).toEqual(contract.patterns);
  });

  it("contract version is known", () => {
    expect(contract.version).toBe(1);
  });
});

describe("FEAT-05 chat matches the contract's chat section", () => {
  const C = contract.chat;
  const keys = (schema: { shape: Record<string, unknown> }) => Object.keys(schema.shape).sort();

  it("socket path and the unauthorized close code", () => {
    expect(chatSocketUrl("https://api.example.com/api")).toBe(`wss://api.example.com/api${C.wsPath}`);
    expect(CLOSE_UNAUTHORIZED).toBe(C.closeCodes.unauthorized);
  });

  it("every frame type the client parses is a server event the BE can send", () => {
    const parsed = ["ready", "message.created", "message.deleted", "removed", "error"];
    for (const t of parsed) expect(C.serverEvents).toContain(t);
    expect(parseChatFrame(JSON.stringify({ type: "error", data: { code: C.errorCodes[0] } }))).not.toBeNull();
  });

  it("response schemas have exactly the contract's fields", () => {
    expect(keys(ChatMemberSchema)).toEqual([...C.fields.member].sort());
    expect(keys(ChatMembersSchema)).toEqual([...C.fields.members].sort());
    expect(keys(SharedProjectSchema)).toEqual([...C.fields.sharedProject].sort());
    expect(keys(ChatMessageSchema)).toEqual([...C.fields.message].sort());
    expect(keys(ChatMessagesPageSchema)).toEqual([...C.fields.messagesPage].sort());
  });

  it("FEAT-08 unread: schemas have exactly the contract's fields", () => {
    expect(keys(ChatUnreadSchema)).toEqual([...C.fields.unread].sort());
    expect(keys(ChatUnreadSchema.shape.items.element)).toEqual([...C.fields.unreadItem].sort());
    expect(keys(ChatReadSchema)).toEqual([...C.fields.readPoint].sort());
  });

  it("FEAT-08 unread: the SSE event type and the cap the badge text relies on", () => {
    expect(CHAT_SSE_EVENT).toBe(C.sseEventType);
    // The server caps each count at 100, so "99+" means "100 or more" and is never cut short.
    expect(C.unreadCap).toBe(100);
    expect(formatUnread(C.unreadCap)).toBe("99+");
    expect(formatUnread(C.unreadCap - 1)).toBe("99");
  });

  it("the page size stays within the contract maximum", () => {
    expect(CHAT_MESSAGES_PAGE_SIZE).toBeLessThanOrEqual(contract.limits.chatMessagesPageMax);
  });
});

describe("FEAT-07 personal access tokens match the contract's tokens section", () => {
  const T = contract.tokens;
  const keys = (schema: { shape: Record<string, unknown> }) => Object.keys(schema.shape).sort();

  it("schemas have exactly the contract's fields", () => {
    expect(keys(ApiTokenSchema)).toEqual([...T.fields.token].sort());
    expect(keys(CreatedApiTokenSchema)).toEqual([...T.fields.createdToken].sort());
  });

  it("statuses, expiry choices, default, cap, prefix and name limit", () => {
    expect([...API_TOKEN_STATUSES]).toEqual(T.statuses);
    expect([...API_TOKEN_EXPIRY_DAYS]).toEqual(T.expiresInDays);
    expect(API_TOKEN_RULES.defaultExpiryDays).toBe(T.defaultExpiresInDays);
    expect(DEFAULT_EXPIRY).toBe(T.defaultExpiresInDays);
    expect(API_TOKEN_RULES.maxActive).toBe(T.maxActive);
    expect(API_TOKEN_RULES.prefix).toBe(T.prefix);
    expect(API_TOKEN_RULES.nameMax).toBe(contract.limits.tokenNameMax);
  });

  it("the MCP path sits at the API origin, not under /api", () => {
    expect(MCP_PATH).toBe(T.mcpPath);
    expect(mcpServerUrl("https://api.example.com/api")).toBe(`https://api.example.com${T.mcpPath}`);
  });
});

describe("FEAT-07d OAuth consent and connected apps match the contract's oauth section", () => {
  const O = contract.oauth;
  const keys = (schema: { shape: Record<string, unknown> }) => Object.keys(schema.shape).sort();
  const option = (outcome: string) => OAuthCheckResultSchema.options.find((o) => o.shape.outcome.value === outcome)!;

  it("the consent page is the authorization endpoint the BE advertises", () => {
    expect(CONSENT_PATH).toBe(O.authorizePath);
  });

  it("check outcomes and their fields", () => {
    expect(OAuthCheckResultSchema.options.map((o) => o.shape.outcome.value)).toEqual(O.checkOutcomes);
    expect(keys(option("ok"))).toEqual([...O.fields.authorizeCheck].sort());
    expect(keys(option("redirect"))).toEqual([...O.fields.authorizeCheckRedirect].sort());
    expect(keys(option("fatal"))).toEqual([...O.fields.authorizeCheckFatal].sort());
  });

  it("decision, forwarded parameters and the grant row", () => {
    expect([...OAUTH_DECISIONS]).toEqual(O.decisions);
    expect([...AUTHORIZE_PARAM_KEYS]).toEqual(O.authorizeParams);
    expect(keys(OAuthAuthorizeParamsSchema)).toEqual([...O.authorizeParams].sort());
    expect(keys(OAuthDecisionResultSchema)).toEqual([...O.fields.authorizeDecision].sort());
    expect(keys(OAuthGrantSchema)).toEqual([...O.fields.grant].sort());
  });
});

describe("FEAT-09 shared tasks match the contract's tasks section", () => {
  const T = contract.tasks;
  const keys = (schema: { shape: Record<string, unknown> }) => Object.keys(schema.shape);

  it("the SSE event name", () => {
    expect(TASKS_SSE_EVENT).toBe(T.sseEventType);
  });

  it("every task row schema has the sharing fields; the user list has its extras", () => {
    for (const f of T.fields.sharing) {
      expect(keys(ProjectTaskSchema)).toContain(f);
      expect(keys(TaskListItemSchema)).toContain(f);
    }
    for (const f of T.fields.userRowExtra) expect(keys(TaskListItemSchema)).toContain(f);
  });

  it("FEAT-22 the star fields, body and answer", () => {
    const { star, starBody, starResult } = contract.tasks.fields;
    for (const f of star) {
      expect(Object.keys(ProjectTaskSchema.shape)).toContain(f);
      expect(Object.keys(StarredTaskSchema.shape)).toContain(f);
    }
    expect(Object.keys(StarTaskRequestSchema.shape)).toEqual(starBody);
    expect(Object.keys(StarResultSchema.shape).sort()).toEqual([...starResult].sort());
    expect(StarredTaskSchema.array().parse(starredFixture.data).length).toBeGreaterThan(0);
    expect(StarResultSchema.parse(starFixture.data).starred).toBe(true);
  });

  it("FEAT-26 tags: values, names, bodies and answers", () => {
    const T = contract.tags;
    expect(TAG_COLORS).toEqual(T.colors);
    expect(TAG_NEW_COLORS).toEqual(T.newColors);
    expect(TAG_MATCHES).toEqual(T.matches);
    expect([TAG_NAME_MAX, TAGS_PER_TASK]).toEqual([T.nameMax, T.perTaskMax]);
    expect([TODAY_LIST, EVERYWHERE_LIST]).toEqual(T.lists);
    const name = new RegExp(T.namePattern, "u");
    for (const n of ["errand", "Deep work", "q1_plan-b", "Müll", "", "--", "a/b", "x".repeat(31)]) expect(isTagName(n), n).toBe(name.test(n));
    const F = T.fields;
    expect(Object.keys(TagsSchema.shape)).toEqual(F.all);
    expect(Object.keys(TagSchema.shape)).toEqual(F.tag);
    expect(Object.keys(TagFilterSchema.shape)).toEqual(F.filter);
    expect(Object.keys(SaveTagFilterRequestSchema.shape)).toEqual(F.filter);
    expect(Object.keys(SetTaskTagsRequestSchema.shape)).toEqual(F.taskTagsBody);
    expect(Object.keys(TaskTagsResultSchema.shape)).toEqual(F.taskTags);
    expect(Object.keys(UpdateTagRequestSchema.shape)).toEqual(F.updateBody);
    expect(Object.keys(MergeTagRequestSchema.shape)).toEqual(F.mergeBody);
    expect(TagsSchema.parse(tagsFixture.data)).toEqual(tagsFixture.data);
    expect(TaskTagsResultSchema.parse(taskTagsFixture.data)).toEqual(taskTagsFixture.data);
    expect(StarredTaskSchema.array().parse(taggedFixture.data)[0].tags.length).toBeGreaterThan(0);
  });

  it("FEAT-27 the table views: values, body and answer", () => {
    const T = contract.tableViews;
    expect(TABLE_STATUSES).toEqual(T.statuses);
    expect(TABLE_DUES).toEqual(T.dueFilters);
    expect(TABLE_GROUPS).toEqual(T.groups);
    expect(TABLE_COLUMNS).toEqual(T.columns);
    expect(TABLE_ALWAYS_SHOWN).toEqual(T.alwaysShown);
    expect(TABLE_SORT_FIELDS).toEqual(T.sortFields);
    expect([TABLE_PROJECTS_MAX, TABLE_WIDTH_MIN, TABLE_WIDTH_MAX]).toEqual([T.projectsMax, T.widthMin, T.widthMax]);
    expect(Object.keys(TableViewSchema.shape)).toEqual(T.fields.saved);
    expect(TableViewSchema.array().parse(tableViewsFixture.data)).toEqual(tableViewsFixture.data);
  });

  it("FEAT-23 the list sorts: values, body and answer", () => {
    const S = contract.sorts;
    expect(SORT_FIELDS).toEqual(S.sortFields);
    expect(SORT_DIRS).toEqual(S.dirs);
    expect(SORT_ORDER_MAX).toBe(S.orderMax);
    expect([TODAY_LIST, EVERYWHERE_LIST]).toEqual(S.lists);
    expect(Object.keys(SaveSortRequestSchema.shape)).toEqual(S.fields.saveBody);
    expect(Object.keys(ListSortSchema.shape)).toEqual(S.fields.saved);
    expect(ListSortSchema.array().parse(sortsFixture.data)[0].order).toHaveLength(2);
  });

  it("the assignee body and the tasks event fields", () => {
    expect(keys(SetTaskAssigneeRequestSchema).sort()).toEqual([...T.fields.assigneeBody].sort());
    expect(T.fields.tasksEvent).toEqual(["project_id"]);
  });
});
