// @vitest-environment jsdom
// End-to-end checks of the screens against an in-memory fake of Supabase.
// They prove the app's own logic. They cannot prove real emails or real database rules.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const h = vi.hoisted(() => {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const db: Record<string, any[]> = { submissions: [], answers: [], goals: [], projects: [], guide_chapters: [] };
  const state: { session: any; admin: boolean; listeners: ((e: string, s: any) => void)[] } = { session: null, admin: false, listeners: [] };
  const ok = { error: null };

  function table(name: string) {
    const filters: ((r: any) => boolean)[] = [];
    let op = "select";
    let patch: any = null;
    let single = false;
    let orderKey = "";
    let max = Infinity;
    const run = () => {
      const rows = db[name];
      const match = rows.filter((r) => filters.every((f) => f(r)));
      if (op === "insert") {
        const made = patch.map((r: any) => ({ id: `gen-${Math.random().toString(36).slice(2)}`, ...r }));
        rows.push(...made);
        return { data: made.map((r: any) => ({ ...r })), error: null };
      }
      if (op === "select") {
        const sorted = orderKey ? [...match].sort((a, b) => a[orderKey] - b[orderKey]) : match;
        const copy = sorted.map((r: any) => ({ ...r }));
        return { data: single ? (copy[0] ?? null) : copy.slice(0, max), error: null };
      }
      if (op === "update") { match.forEach((r) => Object.assign(r, patch)); return { data: match, error: null }; }
      if (op === "delete") { db[name] = rows.filter((r) => !match.includes(r)); return ok; }
      if (op === "upsert") {
        const keys = String(patch.opts.onConflict).split(",");
        for (const row of patch.rows) {
          const ex = rows.find((r) => keys.every((k) => r[k] === row[k]));
          if (ex) Object.assign(ex, row); else rows.push({ ...row });
        }
        return ok;
      }
      return ok;
    };
    const api: any = {
      select: () => api,
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), api),
      in: (k: string, vs: unknown[]) => (filters.push((r) => vs.includes(r[k])), api),
      order: (k: string) => ((orderKey = k), api),
      limit: (n: number) => ((max = n), api),
      insert: (rows: any) => ((op = "insert"), (patch = Array.isArray(rows) ? rows : [rows]), api),
      update: (p: any) => ((op = "update"), (patch = p), api),
      delete: () => ((op = "delete"), api),
      upsert: (rows: any[], opts: any) => ((op = "upsert"), (patch = { rows, opts }), api),
      maybeSingle: () => ((single = true), api),
      then: (res: any, rej: any) => Promise.resolve(run()).then(res, rej),
    };
    return api;
  }

  const supabase = {
    from: table,
    rpc: async (name: string) => ({ data: name === "is_admin" ? state.admin : null, error: null }),
    auth: {
      getSession: async () => ({ data: { session: state.session } }),
      onAuthStateChange: (cb: (e: string, s: any) => void) => {
        state.listeners.push(cb);
        return { data: { subscription: { unsubscribe() {} } } };
      },
      signInWithOtp: vi.fn(async (_a: any) => ({ error: null })),
      verifyOtp: vi.fn(async (_a: any) => {
        state.session = { user: { id: "u1", user_metadata: { full_name: "Ada" } } };
        state.listeners.forEach((l) => l("SIGNED_IN", state.session));
        return { error: null };
      }),
      signOut: async () => {},
    },
  };
  return { db, state, supabase };
});

vi.mock("../lib/supabase", () => ({ supabase: h.supabase, supabaseConfigured: true }));

import { AuthProvider } from "../features/auth/AuthProvider";
import { resetGuideCache } from "../features/guide/useGuide";
import { App } from "./App";

function mount(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}
const signedIn = () => (h.state.session = { user: { id: "u1", user_metadata: { full_name: "Ada" } } });

beforeEach(() => {
  h.db.submissions = [{ id: "s1", user_id: "u1", status: "in_progress", current_part: 0, last_saved_at: "", submitted_at: null }];
  h.db.answers = []; h.db.goals = []; h.db.projects = []; h.db.guide_chapters = [];
  h.state.session = null; h.state.listeners = []; h.state.admin = false;
  resetGuideCache();
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  h.supabase.auth.signInWithOtp.mockClear(); h.supabase.auth.verifyOtp.mockClear();
  localStorage.clear();
  if (!globalThis.crypto?.randomUUID) {
    let n = 0;
    vi.stubGlobal("crypto", { ...(globalThis.crypto ?? {}), randomUUID: () => `id-${++n}` });
  }
});
afterEach(() => cleanup());

describe("sign-in with an email code", () => {
  it("asks for a code for invited emails only, then verifies it and opens Part 1", async () => {
    mount("/signin");
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "Ada@Example.com " } });
    fireEvent.click(screen.getByRole("button", { name: /send me a code/i }));
    await screen.findByLabelText(/enter your code/i);
    expect(h.supabase.auth.signInWithOtp).toHaveBeenCalledWith({ email: "ada@example.com", options: { shouldCreateUser: false } });

    fireEvent.change(screen.getByLabelText(/enter your code/i), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    await screen.findByText(/Part 1 of 6/);
    expect(h.supabase.auth.verifyOtp).toHaveBeenCalledWith({ email: "ada@example.com", token: "123456", type: "email" });
  });

  it("rejects a badly typed email without calling Supabase", async () => {
    mount("/signin");
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "nope" } });
    fireEvent.click(screen.getByRole("button", { name: /send me a code/i }));
    await screen.findByText(/valid email address/i);
    expect(h.supabase.auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it("shows a friendly message when the email is not on the list", async () => {
    h.supabase.auth.signInWithOtp.mockResolvedValueOnce({ error: { status: 400 } } as never);
    mount("/signin");
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "stranger@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /send me a code/i }));
    await screen.findByText(/could not send a code/i);
  });

  it("rejects a wrong-length code before calling Supabase", async () => {
    mount("/signin");
    fireEvent.change(screen.getByLabelText(/your email/i), { target: { value: "ada@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /send me a code/i }));
    await screen.findByLabelText(/enter your code/i);
    fireEvent.change(screen.getByLabelText(/enter your code/i), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    await screen.findByText(/enter the digits/i);
    expect(h.supabase.auth.verifyOtp).not.toHaveBeenCalled();
  });
});

describe("returning visitors", () => {
  it("shows Begin to a new visitor", async () => {
    mount("/");
    await screen.findByRole("link", { name: /begin/i });
  });

  it("sends an already signed-in person straight to their saved work", async () => {
    signedIn();
    mount("/");
    await screen.findByText(/Part 1 of 6/);
    expect(screen.queryByRole("link", { name: /begin/i })).toBeNull();
  });

  it("keeps them where they left off", async () => {
    signedIn();
    h.db.submissions[0].current_part = 3;
    mount("/");
    await screen.findByText(/Part 4 of 6/);
  });
});

describe("the journey", () => {
  it("autosaves typed answers to the database", async () => {
    signedIn();
    mount("/plan/1");
    const box = await screen.findByLabelText(/what are you proud of/i);
    fireEvent.change(box, { target: { value: "Finishing my course" } });
    await waitFor(() => expect(h.db.answers).toEqual([expect.objectContaining({ submission_id: "s1", question_key: "proud", value: "Finishing my course" })]), { timeout: 3000 });
  });

  it("lets a participant add more than three goals, and saves them all", async () => {
    signedIn();
    mount("/plan/4");
    await screen.findByText(/Part 4 of 6/);
    fireEvent.click(screen.getByRole("button", { name: /add a goal/i }));
    for (let i = 0; i < 5; i++) fireEvent.click(await screen.findByRole("button", { name: /add another goal/i }));
    expect(screen.getAllByRole("heading", { name: /^Goal \d/ })).toHaveLength(6);
    fireEvent.change(screen.getAllByLabelText("Goal in a sentence")[5], { target: { value: "Sixth goal" } });
    await waitFor(() => expect(h.db.goals).toHaveLength(6), { timeout: 3000 });
    expect(h.db.goals.some((g) => g.title === "Sixth goal")).toBe(true);
    expect(h.db.goals.map((g) => g.position).sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("removes a goal after confirmation", async () => {
    signedIn();
    h.db.goals = [{ id: "g1", submission_id: "s1", position: 0, title: "Keep me", why: "", success: "", become: "", steps: [] }, { id: "g2", submission_id: "s1", position: 1, title: "Drop me", why: "", success: "", become: "", steps: [] }];
    mount("/plan/4");
    await screen.findByText(/Part 4 of 6/);
    fireEvent.click(screen.getAllByRole("button", { name: /^remove$/i })[1]);
    fireEvent.click(screen.getByRole("button", { name: /yes, remove it/i }));
    await waitFor(() => expect(h.db.goals.map((g) => g.id)).toEqual(["g1"]), { timeout: 3000 });
  });

  it("restores unsent answers saved on this device after a refresh", async () => {
    signedIn();
    localStorage.setItem("iwp-pending-u1", JSON.stringify({ upserts: [{ table: "answers", key: "proud", row: { submission_id: "s1", question_key: "proud", value: "Typed offline" } }], deletes: [] }));
    mount("/plan/1");
    const box = (await screen.findByLabelText(/what are you proud of/i)) as HTMLTextAreaElement;
    expect(box.value).toBe("Typed offline");
    await waitFor(() => expect(h.db.answers).toHaveLength(1), { timeout: 3000 });
  });

  it("reviews, submits and then locks the plan", async () => {
    signedIn();
    h.db.answers = [{ submission_id: "s1", question_key: "proud", value: "Something" }];
    mount("/review");
    await screen.findByText(/Review your answers/i);
    fireEvent.click(screen.getByRole("button", { name: /^submit$/i }));
    fireEvent.click(screen.getByRole("button", { name: /yes, submit/i }));
    await screen.findByRole("heading", { name: /submitted/i });
    expect(h.db.submissions[0].status).toBe("submitted");
  });

  it("sends a submitted participant to the locked review, not the editor", async () => {
    signedIn();
    h.db.submissions[0].status = "submitted";
    mount("/plan/2");
    await screen.findByText(/answers are submitted and locked/i);
    expect(screen.queryByRole("button", { name: /save and continue/i })).toBeNull();
  });
});

const chapter = (over: Record<string, unknown>) => ({ id: "c1", position: 0, slug: "first", title: "First chapter", summary: "About first", body: "## A heading\n\nSome text with a link https://example.org/page here.\n\n- one\n- two", published: true, ...over });

describe("the guide for participants", () => {
  it("shows the Guide link, lists only published chapters and renders the text", async () => {
    signedIn();
    h.db.guide_chapters = [chapter({}), chapter({ id: "c2", position: 1, slug: "hidden", title: "Hidden draft", published: false })];
    mount("/plan/1");
    const link = await screen.findByRole("link", { name: "Guide" });
    fireEvent.click(link);
    await screen.findByText(/First chapter/);
    expect(screen.queryByText(/Hidden draft/)).toBeNull();
    fireEvent.click(screen.getByText(/First chapter/));
    await screen.findByRole("heading", { name: "A heading" });
    expect(screen.getByRole("link", { name: "https://example.org/page" }).getAttribute("href")).toBe("https://example.org/page");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("hides the Guide when nothing is published", async () => {
    signedIn();
    h.db.guide_chapters = [chapter({ published: false })];
    mount("/guide");
    await screen.findByText(/Part 1 of 6/);
    expect(screen.queryByRole("link", { name: "Guide" })).toBeNull();
  });
});

describe("the guide editor for the admin", () => {
  it("edits, publishes, adds, reorders and deletes chapters", async () => {
    signedIn();
    h.state.admin = true;
    h.db.guide_chapters = [chapter({ published: false }), chapter({ id: "c2", position: 1, slug: "second", title: "Second chapter", published: false })];
    mount("/admin/guide");
    fireEvent.click(await screen.findByRole("button", { name: /edit first chapter/i }));
    fireEvent.change(await screen.findByLabelText(/chapter text/i), { target: { value: "My own words." } });
    fireEvent.click(screen.getByLabelText(/published/i));
    fireEvent.click(screen.getByRole("button", { name: /save chapter/i }));
    await screen.findByText("Saved.");
    expect(h.db.guide_chapters[0].body).toBe("My own words.");
    expect(h.db.guide_chapters[0].published).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /move first chapter down/i }));
    await waitFor(() => expect(h.db.guide_chapters.find((c) => c.id === "c1")!.position).toBe(1));
    expect(h.db.guide_chapters.find((c) => c.id === "c2")!.position).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: /add a chapter/i }));
    await waitFor(() => expect(h.db.guide_chapters).toHaveLength(3));
    expect(h.db.guide_chapters[2]).toMatchObject({ title: "New chapter", published: false });

    fireEvent.click(await screen.findByRole("button", { name: /^delete$/i }));
    fireEvent.click(screen.getByRole("button", { name: /yes, delete it/i }));
    await waitFor(() => expect(h.db.guide_chapters).toHaveLength(2));
  });
});
