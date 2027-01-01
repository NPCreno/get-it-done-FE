import { beforeEach, describe, expect, it, vi } from "vitest";
import { addTaskFile, startFile } from "@/app/api/fileRequests";
import type { TaskFile } from "@/app/contracts/files";
import { addUploads, cancelUpload, retryUpload, uploads } from "../fileUploads";

vi.mock("@/app/api/fileRequests", () => ({ startFile: vi.fn(), addTaskFile: vi.fn() }));
const put = vi.hoisted(() => vi.fn());
vi.mock("@vercel/blob/client", () => ({ put }));

const to = { taskId: "t1", task: { title: "Pricing" }, inComment: false };
const file = (name: string) => new File(["hello"], name);
const flush = () => vi.waitFor(() => expect(uploads.busy()).toHaveLength(0));
const ok = (data: unknown) => ({ ok: true, status: 200, data, message: "" }) as never;
const no = (status: number, message: string) => ({ ok: false, status, message }) as never;

describe("FEAT-31 uploads", () => {
  beforeEach(() => {
    uploads.all().forEach((u) => cancelUpload(u.id));
    vi.clearAllMocks();
    vi.mocked(startFile).mockResolvedValue(ok({ mode: "blob", pathname: "tasks/u/x.pdf", token: "k" }));
    put.mockImplementation(async () => ({ url: "https://s/x.pdf" }));
    vi.mocked(addTaskFile).mockImplementation(async (b) => ok({ id: b.id, name: b.name } as TaskFile));
  });

  it("sends three at a time, and tells of each one that is there", async () => {
    let going = 0;
    let most = 0;
    put.mockImplementation(async () => {
      most = Math.max(most, ++going);
      await new Promise((r) => setTimeout(r, 5));
      going--;
      return { url: "https://s/x.pdf" };
    });
    const done: string[] = [];
    addUploads("u1", ["a.pdf", "b.pdf", "c.pdf", "d.pdf", "e.pdf"].map(file), to, (f) => done.push(f.name));
    expect(uploads.busy("t1")).toHaveLength(5);
    await flush();
    expect(most).toBe(3);
    expect(done.sort()).toEqual(["a.pdf", "b.pdf", "c.pdf", "d.pdf", "e.pdf"]);
    expect(uploads.landed("t1")).toBe(5);
    expect(uploads.all()).toHaveLength(0);
  });

  it("a lost connection can be tried again without sending the bytes twice", async () => {
    vi.mocked(addTaskFile).mockResolvedValueOnce(no(0, "offline"));
    const [u] = addUploads("u1", [file("a.pdf")], to, () => undefined);
    await vi.waitFor(() => expect(uploads.all()[0]).toMatchObject({ state: "failed", error: "connection lost" }));
    retryUpload(u.id);
    await flush();
    expect(uploads.arrived(u.id)?.name).toBe("a.pdf");
    expect(put).toHaveBeenCalledTimes(1);
  });

  it("says the server's reason", async () => {
    vi.mocked(startFile).mockResolvedValueOnce(no(503, "Files are not set up here."));
    addUploads("u1", [file("a.pdf")], to, () => undefined);
    await vi.waitFor(() => expect(uploads.all()[0]).toMatchObject({ state: "failed", error: "files are not set up here" }));
  });

  it("one that was cancelled is never told of, and another person's are dropped", async () => {
    const done = vi.fn();
    const [u] = addUploads("u1", [file("a.pdf")], to, done);
    cancelUpload(u.id);
    await new Promise((r) => setTimeout(r, 10));
    expect(done).not.toHaveBeenCalled();
    addUploads("u1", [file("b.pdf")], to, done);
    addUploads("u2", [file("c.pdf")], to, () => undefined);
    await flush();
    expect(done).not.toHaveBeenCalled();
  });
});
