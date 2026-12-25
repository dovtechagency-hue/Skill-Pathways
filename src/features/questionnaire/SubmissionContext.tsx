import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "../../lib/supabase";
import { SaveQueue, type Persist, type SaveStatus, type Row, type Table } from "../../lib/saveQueue";
import type { Answers, Goal, ItemKind, Project, Submission, SubmissionData } from "../../lib/types";
import { useAuth } from "../auth/AuthProvider";

interface Ctx {
  loading: boolean;
  error: string | null;
  submission: Submission | null;
  data: SubmissionData;
  locked: boolean;
  saveStatus: SaveStatus;
  setAnswer: (key: string, value: unknown) => void;
  addItem: (kind: ItemKind) => void;
  updateItem: (kind: ItemKind, id: string, patch: Partial<Goal & Project>) => void;
  removeItem: (kind: ItemKind, id: string) => void;
  goToPart: (n: number) => void;
  /** Returns an error message, or null on success. */
  submit: () => Promise<string | null>;
}

const EMPTY: SubmissionData = { answers: {}, goals: [], projects: [] };
const SubCtx = createContext<Ctx | null>(null);

const persist: Persist = {
  async upsert(table: Table, rows: Row[]) {
    const onConflict = table === "answers" ? "submission_id,question_key" : "id";
    const { error } = await supabase.from(table).upsert(rows, { onConflict });
    if (error) throw error;
  },
  async remove(table, ids) {
    const { error } = await supabase.from(table).delete().in("id", ids);
    if (error) throw error;
  },
};

// The row holds exactly the table's columns (see supabase/migrations/0001_init.sql).
function itemRow(it: Goal | Project): Row {
  return { ...it } as unknown as Row;
}

export function SubmissionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [data, setData] = useState<SubmissionData>(EMPTY);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const dataRef = useRef<SubmissionData>(EMPTY);
  const subRef = useRef<Submission | null>(null);
  const queueRef = useRef<SaveQueue | null>(null);

  const commit = useCallback((next: SubmissionData) => {
    dataRef.current = next;
    setData(next);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const uid = user.id;

    (async () => {
      setLoading(true);
      setError(null);
      const { data: sub, error: subErr } = await supabase.from("submissions").select("*").eq("user_id", uid).maybeSingle();
      if (!active) return;
      if (subErr || !sub) {
        setError("We could not load your plan. Refresh the page. If this keeps happening, message TVO.");
        setLoading(false);
        return;
      }
      const [a, g, p] = await Promise.all([
        supabase.from("answers").select("question_key,value").eq("submission_id", sub.id),
        supabase.from("goals").select("*").eq("submission_id", sub.id).order("position"),
        supabase.from("projects").select("*").eq("submission_id", sub.id).order("position"),
      ]);
      if (!active) return;
      if (a.error || g.error || p.error) {
        setError("We could not load your answers. Refresh the page. If this keeps happening, message TVO.");
        setLoading(false);
        return;
      }

      const answers: Answers = {};
      for (const r of a.data ?? []) answers[r.question_key as string] = r.value;
      let goals = (g.data ?? []) as Goal[];
      let projects = (p.data ?? []) as Project[];

      const queue = new SaveQueue({
        persist,
        onStatus: setSaveStatus,
        storage: typeof localStorage === "undefined" ? null : localStorage,
        storageKey: `iwp-pending-${uid}`,
      });
      queueRef.current = queue;

      // Re-apply anything that was typed but never reached the server.
      if (sub.status === "in_progress") {
        const snap = queue.restore();
        for (const u of snap.upserts) {
          if (u.table === "answers") answers[u.key] = u.row.value;
          if (u.table === "goals") goals = [...goals.filter((x) => x.id !== u.key), u.row as unknown as Goal];
          if (u.table === "projects") projects = [...projects.filter((x) => x.id !== u.key), u.row as unknown as Project];
        }
        for (const d of snap.deletes) {
          if (d.table === "goals") goals = goals.filter((x) => x.id !== d.id);
          if (d.table === "projects") projects = projects.filter((x) => x.id !== d.id);
        }
        goals.sort((x, y) => x.position - y.position);
        projects.sort((x, y) => x.position - y.position);
      }

      subRef.current = sub as Submission;
      setSubmission(sub as Submission);
      commit({ answers, goals, projects });
      setLoading(false);
    })();

    const flush = () => void queueRef.current?.flush();
    const onVisibility = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", flush);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", flush);
      queueRef.current?.dispose();
      queueRef.current = null;
    };
  }, [user, commit]);

  const locked = submission?.status === "submitted";

  const setAnswer = useCallback((key: string, value: unknown) => {
    const sub = subRef.current;
    const q = queueRef.current;
    if (!sub || !q || sub.status === "submitted") return;
    commit({ ...dataRef.current, answers: { ...dataRef.current.answers, [key]: value } });
    q.mark("answers", key, { submission_id: sub.id, question_key: key, value });
  }, [commit]);

  const addItem = useCallback((kind: ItemKind) => {
    const sub = subRef.current;
    const q = queueRef.current;
    if (!sub || !q || sub.status === "submitted") return;
    const list = dataRef.current[kind] as (Goal | Project)[];
    const position = list.reduce((m, x) => Math.max(m, x.position), -1) + 1;
    const base = { id: crypto.randomUUID(), submission_id: sub.id, position, steps: [] as string[] };
    const item = kind === "goals"
      ? ({ ...base, title: "", why: "", success: "", become: "" } as Goal)
      : ({ ...base, name: "", what: "", need: "", challenge: "" } as Project);
    commit({ ...dataRef.current, [kind]: [...list, item] } as SubmissionData);
    q.mark(kind, item.id, itemRow(item));
  }, [commit]);

  const updateItem = useCallback((kind: ItemKind, id: string, patch: Partial<Goal & Project>) => {
    const q = queueRef.current;
    if (!q || subRef.current?.status === "submitted") return;
    const list = dataRef.current[kind] as (Goal | Project)[];
    const old = list.find((x) => x.id === id);
    if (!old) return;
    const item = { ...old, ...patch } as Goal | Project;
    commit({ ...dataRef.current, [kind]: list.map((x) => (x.id === id ? item : x)) } as SubmissionData);
    q.mark(kind, id, itemRow(item));
  }, [commit]);

  const removeItem = useCallback((kind: ItemKind, id: string) => {
    const q = queueRef.current;
    if (!q || subRef.current?.status === "submitted") return;
    const list = dataRef.current[kind] as (Goal | Project)[];
    commit({ ...dataRef.current, [kind]: list.filter((x) => x.id !== id) } as SubmissionData);
    q.markDelete(kind, id);
  }, [commit]);

  const goToPart = useCallback((n: number) => {
    const sub = subRef.current;
    if (!sub || sub.status === "submitted") return;
    const next = { ...sub, current_part: n };
    subRef.current = next;
    setSubmission(next);
    void supabase.from("submissions").update({ current_part: n }).eq("id", sub.id);
  }, []);

  const submit = useCallback(async (): Promise<string | null> => {
    const sub = subRef.current;
    const q = queueRef.current;
    if (!sub || !q) return "Something is not ready yet. Refresh and try again.";
    const saved = await q.flush();
    if (!saved) return "Some answers are not saved yet. Check your connection, wait a moment, and try again.";
    const { data: rows, error: err } = await supabase.from("submissions").update({ status: "submitted" }).eq("id", sub.id).select("id");
    if (err || !rows || rows.length === 0) return "We could not submit. Please try again.";
    const next: Submission = { ...sub, status: "submitted" };
    subRef.current = next;
    setSubmission(next);
    return null;
  }, []);

  const value = useMemo<Ctx>(
    () => ({ loading, error, submission, data, locked, saveStatus, setAnswer, addItem, updateItem, removeItem, goToPart, submit }),
    [loading, error, submission, data, locked, saveStatus, setAnswer, addItem, updateItem, removeItem, goToPart, submit],
  );
  return <SubCtx.Provider value={value}>{children}</SubCtx.Provider>;
}

export function useSubmission(): Ctx {
  const v = useContext(SubCtx);
  if (!v) throw new Error("useSubmission must be used inside SubmissionProvider");
  return v;
}
