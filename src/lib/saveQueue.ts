// Framework-free autosave engine. React code only calls mark / markDelete / flush.
// - Debounces and batches writes.
// - Keeps unsent changes in browser storage, so a closed tab or dropped connection loses nothing.
// - Retries with backoff after a failure.

export type SaveStatus = "idle" | "saving" | "saved" | "error" | "offline";
export type Table = "answers" | "goals" | "projects";
export type Row = Record<string, unknown>;

export interface Persist {
  upsert(table: Table, rows: Row[]): Promise<void>;
  remove(table: "goals" | "projects", ids: string[]): Promise<void>;
}

interface Upsert { table: Table; key: string; row: Row }
interface Delete { table: "goals" | "projects"; id: string }
export interface PendingSnapshot { upserts: Upsert[]; deletes: Delete[] }

interface Options {
  persist: Persist;
  onStatus: (s: SaveStatus) => void;
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  storageKey?: string;
  delay?: number;
  retryBase?: number;
  isOnline?: () => boolean;
}

export class SaveQueue {
  private upserts = new Map<string, Upsert>();
  private deletes = new Map<string, Delete>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running: Promise<void> | null = null;
  private failures = 0;
  private disposed = false;
  private delay: number;
  private retryBase: number;

  constructor(private o: Options) {
    this.delay = o.delay ?? 800;
    this.retryBase = o.retryBase ?? 2000;
  }

  get pending(): number {
    return this.upserts.size + this.deletes.size;
  }

  mark(table: Table, key: string, row: Row): void {
    this.deletes.delete(`${table}:${key}`);
    this.upserts.set(`${table}:${key}`, { table, key, row });
    this.persistLocal();
    this.schedule(this.delay);
  }

  markDelete(table: "goals" | "projects", id: string): void {
    this.upserts.delete(`${table}:${id}`);
    this.deletes.set(`${table}:${id}`, { table, id });
    this.persistLocal();
    this.schedule(this.delay);
  }

  /** Loads unsent changes from a previous visit. Returns them so the UI can show them. */
  restore(): PendingSnapshot {
    const snap: PendingSnapshot = { upserts: [], deletes: [] };
    try {
      const raw = this.o.storage?.getItem(this.o.storageKey ?? "");
      if (!raw) return snap;
      const parsed = JSON.parse(raw) as Partial<PendingSnapshot>;
      for (const u of parsed.upserts ?? []) {
        this.upserts.set(`${u.table}:${u.key}`, u);
        snap.upserts.push(u);
      }
      for (const d of parsed.deletes ?? []) {
        this.deletes.set(`${d.table}:${d.id}`, d);
        snap.deletes.push(d);
      }
    } catch {
      /* corrupt or unavailable storage: ignore */
    }
    if (this.pending > 0) this.schedule(0);
    return snap;
  }

  /** Saves everything now. Resolves true only if nothing is left unsaved. */
  async flush(): Promise<boolean> {
    this.clearTimer();
    if (this.running) await this.running;
    if (this.pending === 0) return true;
    const run = this.doFlush();
    this.running = run;
    try {
      await run;
    } finally {
      if (this.running === run) this.running = null;
    }
    return this.pending === 0;
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }

  private online(): boolean {
    return this.o.isOnline ? this.o.isOnline() : typeof navigator === "undefined" ? true : navigator.onLine;
  }

  private schedule(ms: number): void {
    if (this.disposed) return;
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, ms);
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private async doFlush(): Promise<void> {
    const ups = [...this.upserts.values()];
    const dels = [...this.deletes.values()];
    this.upserts.clear();
    this.deletes.clear();
    this.o.onStatus("saving");
    try {
      for (const table of ["answers", "goals", "projects"] as Table[]) {
        const rows = ups.filter((u) => u.table === table).map((u) => u.row);
        if (rows.length) await this.o.persist.upsert(table, rows);
      }
      for (const table of ["goals", "projects"] as const) {
        const ids = dels.filter((d) => d.table === table).map((d) => d.id);
        if (ids.length) await this.o.persist.remove(table, ids);
      }
      this.failures = 0;
      this.persistLocal();
      if (this.pending > 0) this.schedule(this.delay);
      else this.o.onStatus("saved");
    } catch {
      // Put the unsent work back, without overwriting anything edited since.
      for (const u of ups) {
        const k = `${u.table}:${u.key}`;
        if (!this.upserts.has(k) && !this.deletes.has(k)) this.upserts.set(k, u);
      }
      for (const d of dels) {
        const k = `${d.table}:${d.id}`;
        if (!this.deletes.has(k)) this.deletes.set(k, d);
      }
      this.failures += 1;
      this.persistLocal();
      this.o.onStatus(this.online() ? "error" : "offline");
      this.schedule(Math.min(30000, this.retryBase * 2 ** (this.failures - 1)));
    }
  }

  private persistLocal(): void {
    const { storage, storageKey } = this.o;
    if (!storage || !storageKey) return;
    try {
      if (this.pending === 0) storage.removeItem(storageKey);
      else storage.setItem(storageKey, JSON.stringify({ upserts: [...this.upserts.values()], deletes: [...this.deletes.values()] }));
    } catch {
      /* storage full or blocked: saving to the server still works */
    }
  }
}
