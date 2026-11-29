import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * R3 §4: the linked task in timerService and the focus round it records. Same stubs as timerRounds.test.ts:
 * fake timers, a stub window and localStorage.
 */

const KEY = "pomodoroTimerState";
const QUEUE = "gid_focus_queue";
let store: Record<string, string>;
type Service = import("../timerService").TimerService;
let mod: typeof import("../timerService");

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-30T09:00:00.000Z"));
  store = {};
  const localStorage = {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: (k: string) => {
      delete store[k];
    },
  };
  vi.stubGlobal("window", { addEventListener: vi.fn(), removeEventListener: vi.fn(), localStorage });
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal(
    "Audio",
    class {
      src = "";
      volume = 1;
      play = () => Promise.resolve();
      pause = () => undefined;
    }
  );
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.resetModules();
  mod = await import("../timerService");
  mod.TimerService.getInstance().destroy();
});

afterEach(() => {
  mod.TimerService.getInstance().destroy();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function fresh(saved?: object): Service {
  mod.TimerService.getInstance().destroy();
  if (saved) store[KEY] = JSON.stringify(saved);
  else delete store[KEY];
  return mod.TimerService.getInstance();
}

/** Run `type` until it reaches 0 (resuming the same type keeps its own time left, so run whatever is left). */
function finish(s: Service, type: "pomodoro" | "shortBreak" | "longBreak", seconds: number) {
  s.start(type, seconds);
  vi.advanceTimersByTime((s.getCurrentState().timeLeft + 1) * 1000);
}

const queue = () => JSON.parse(store[QUEUE] ?? "[]") as { taskId?: string; minutes: number; startedAt: string; endedAt: string }[];

describe("the linked task", () => {
  it("is set, saved and loaded with the timer state", () => {
    const s = fresh();
    s.linkTask({ taskId: "t1", title: "Write the About page draft" });
    expect(s.getCurrentState().linkedTask).toEqual({ taskId: "t1", title: "Write the About page draft" });
    expect(JSON.parse(store[KEY]).linkedTask).toEqual({ taskId: "t1", title: "Write the About page draft" });
    const again = fresh(JSON.parse(store[KEY]));
    expect(again.getCurrentState().linkedTask).toEqual({ taskId: "t1", title: "Write the About page draft" });
  });

  it("completing or deleting that task unlinks it; another task leaves it", () => {
    const s = fresh();
    s.linkTask({ taskId: "t1", title: "A" });
    s.unlinkIfTask("t2");
    expect(s.getCurrentState().linkedTask?.taskId).toBe("t1");
    s.unlinkIfTask("t1");
    expect(s.getCurrentState().linkedTask).toBeNull();
  });

  it("a broken stored link loads as none", () => {
    expect(mod.storedLinkedTask({ taskId: 3 })).toBeNull();
    expect(mod.storedLinkedTask(null)).toBeNull();
    expect(mod.storedLinkedTask({ taskId: "t", title: "x" })).toEqual({ taskId: "t", title: "x" });
  });
});

describe("a focus round reaching 0", () => {
  it("queues one session with the linked task; endedAt is now, startedAt 25 min before", () => {
    const s = fresh();
    s.linkTask({ taskId: "t1", title: "A" });
    finish(s, "pomodoro", 3);
    const q = queue();
    expect(q).toHaveLength(1);
    expect(q[0].taskId).toBe("t1");
    expect(q[0].minutes).toBe(25);
    expect(Date.parse(q[0].endedAt) - Date.parse(q[0].startedAt)).toBe(25 * 60_000);
  });

  it("without a link it still counts (the week only)", () => {
    const s = fresh();
    finish(s, "pomodoro", 2);
    expect(queue()).toHaveLength(1);
    expect(queue()[0].taskId).toBeUndefined();
  });

  it("breaks are never recorded", () => {
    const s = fresh();
    finish(s, "shortBreak", 2);
    expect(queue()).toEqual([]);
  });

  it("a round that ended while the app was closed is not counted", () => {
    fresh({ currentTimerType: "pomodoro", currentTimeLeft: 60, isRunning: true, endTime: Date.now() - 1000, savedAt: Date.now() - 120_000 });
    expect(queue()).toEqual([]);
  });
});
