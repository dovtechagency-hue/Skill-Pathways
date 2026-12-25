import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SaveQueue, type Persist, type SaveStatus, type Row } from "./saveQueue";

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  };
}

function setup(opts: { failTimes?: number } = {}) {
  let fails = opts.failTimes ?? 0;
  const upsert = vi.fn(async (_t: string, _rows: Row[]) => {
    if (fails > 0) { fails -= 1; throw new Error("network"); }
  });
  const remove = vi.fn(async () => {});
  const persist = { upsert, remove } as unknown as Persist;
  const statuses: SaveStatus[] = [];
  const storage = memoryStorage();
  const q = new SaveQueue({ persist, onStatus: (s) => statuses.push(s), storage, storageKey: "k", delay: 100, retryBase: 1000, isOnline: () => true });
  return { q, upsert, remove, statuses, storage };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("SaveQueue", () => {
  it("batches quick edits into one save per table", async () => {
    const { q, upsert, statuses } = setup();
    q.mark("answers", "a", { question_key: "a", value: "1" });
    q.mark("answers", "b", { question_key: "b", value: "2" });
    q.mark("answers", "c", { question_key: "c", value: "3" });
    expect(upsert).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(150);
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0][1]).toHaveLength(3);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("keeps only the latest value for the same field", async () => {
    const { q, upsert } = setup();
    q.mark("answers", "a", { question_key: "a", value: "first" });
    q.mark("answers", "a", { question_key: "a", value: "second" });
    await vi.advanceTimersByTimeAsync(150);
    expect(upsert.mock.calls[0][1]).toEqual([{ question_key: "a", value: "second" }]);
  });

  it("keeps unsaved work and retries after a failure", async () => {
    const { q, upsert, statuses, storage } = setup({ failTimes: 1 });
    q.mark("goals", "g1", { id: "g1", title: "x" });
    await vi.advanceTimersByTimeAsync(150);
    expect(statuses.at(-1)).toBe("error");
    expect(q.pending).toBe(1);
    expect(storage.raw.get("k")).toContain("g1");
    await vi.advanceTimersByTimeAsync(1100);
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(statuses.at(-1)).toBe("saved");
    expect(q.pending).toBe(0);
    expect(storage.raw.has("k")).toBe(false);
  });

  it("flush() reports false while saving keeps failing", async () => {
    const { q } = setup({ failTimes: 99 });
    q.mark("answers", "a", { question_key: "a", value: "1" });
    expect(await q.flush()).toBe(false);
    q.dispose();
  });

  it("flush() saves immediately and reports true", async () => {
    const { q, upsert } = setup();
    q.mark("answers", "a", { question_key: "a", value: "1" });
    expect(await q.flush()).toBe(true);
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it("deleting an unsaved item cancels its save and removes it on the server", async () => {
    const { q, upsert, remove } = setup();
    q.mark("goals", "g1", { id: "g1" });
    q.markDelete("goals", "g1");
    await vi.advanceTimersByTimeAsync(150);
    expect(upsert).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith("goals", ["g1"]);
  });

  it("restores unsent changes from a previous visit and saves them", async () => {
    const storage = memoryStorage();
    storage.setItem("k", JSON.stringify({ upserts: [{ table: "answers", key: "a", row: { question_key: "a", value: "kept" } }], deletes: [] }));
    const upsert = vi.fn(async () => {});
    const q = new SaveQueue({ persist: { upsert, remove: vi.fn() } as unknown as Persist, onStatus: () => {}, storage, storageKey: "k", delay: 100 });
    const snap = q.restore();
    expect(snap.upserts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(50);
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});
