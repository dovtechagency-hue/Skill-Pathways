import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import type { Answers, Goal, Project, SubmissionData } from "../../lib/types";
import { Bar } from "../questionnaire/Bar";
import { SubmissionView } from "../questionnaire/SubmissionView";
import { PdfButton } from "../pdf/PdfButton";
import { functionErrorMessage } from "./functionsError";

interface Loaded {
  userId: string;
  status: "in_progress" | "submitted";
  name: string;
  email: string;
  data: SubmissionData;
}

export function AdminSubmission() {
  const { id } = useParams();
  const nav = useNavigate();
  const [info, setInfo] = useState<Loaded | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [noteState, setNoteState] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const noteReady = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const [sub, a, g, p, n] = await Promise.all([
      supabase.from("submissions").select("id,user_id,status,profiles(full_name,email)").eq("id", id).maybeSingle(),
      supabase.from("answers").select("question_key,value").eq("submission_id", id),
      supabase.from("goals").select("*").eq("submission_id", id).order("position"),
      supabase.from("projects").select("*").eq("submission_id", id).order("position"),
      supabase.from("facilitator_notes").select("body").eq("submission_id", id).maybeSingle(),
    ]);
    if (sub.error || !sub.data || a.error || g.error || p.error) {
      setErr("Could not load this submission.");
      return;
    }
    const answers: Answers = {};
    for (const r of a.data ?? []) answers[r.question_key as string] = r.value;
    const prof = sub.data.profiles as unknown as { full_name: string; email: string } | { full_name: string; email: string }[] | null;
    const pr = Array.isArray(prof) ? prof[0] : prof;
    setInfo({
      userId: sub.data.user_id as string,
      status: sub.data.status as Loaded["status"],
      name: pr?.full_name || "Participant",
      email: pr?.email || "",
      data: { answers, goals: (g.data ?? []) as Goal[], projects: (p.data ?? []) as Project[] },
    });
    setNote((n.data?.body as string | undefined) ?? "");
    noteReady.current = true;
  }, [id]);

  useEffect(() => {
    void load();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);

  function onNote(v: string) {
    setNote(v);
    if (!noteReady.current || !id) return;
    setNoteState("Saving…");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const { error } = await supabase.from("facilitator_notes").upsert({ submission_id: id, body: v }, { onConflict: "submission_id" });
      setNoteState(error ? "Not saved. Check your connection." : "Saved");
    }, 800);
  }

  async function reopen() {
    if (!id) return;
    setBusy(true);
    const { error } = await supabase.rpc("admin_reopen_submission", { sid: id });
    setBusy(false);
    if (error) setErr("Could not reopen this submission.");
    else void load();
  }

  async function remove() {
    if (!info) return;
    setBusy(true);
    const { error } = await supabase.functions.invoke("admin-delete-participant", { body: { user_id: info.userId } });
    setBusy(false);
    if (error) setErr(await functionErrorMessage(error, "Could not remove this participant."));
    else nav("/admin", { replace: true });
  }

  return (
    <>
      <Bar right={<Link className="lnk" to="/admin">All participants</Link>} />
      <main className="wrap" style={{ paddingBottom: 48 }}>
        {err && <p className="err" role="alert">{err}</p>}
        {!info && !err && <p className="intro" role="status">Loading…</p>}
        {info && (
          <>
            <p className="part">{info.status === "submitted" ? "Submitted" : "In progress"} · {info.email}</p>
            <h2>{info.name}</h2>
            <div className="row" style={{ margin: "8px 0 18px" }}>
              <PdfButton name={info.name} data={info.data} label="Download PDF" />
              {info.status === "submitted" && (
                <button className="btn ghost" type="button" disabled={busy} onClick={() => void reopen()}>Reopen for editing</button>
              )}
            </div>

            <section className="card">
              <div className="ch"><h3>My notes</h3><span className="save" aria-live="polite">{noteState}</span></div>
              <label className="lab" htmlFor="notes">Private notes for your conversation</label>
              <textarea id="notes" className="in" rows={5} value={note} onChange={(e) => onNote(e.target.value)} maxLength={20000} />
            </section>

            <SubmissionView data={info.data} />

            <section className="card">
              <div className="ch"><h3>Remove participant</h3></div>
              <p className="intro" style={{ marginTop: 8 }}>This deletes their account and everything they entered. It cannot be undone.</p>
              {confirmRemove ? (
                <div className="row">
                  <button className="btn danger" type="button" disabled={busy} onClick={() => void remove()}>Yes, delete permanently</button>
                  <button className="btn ghost" type="button" onClick={() => setConfirmRemove(false)}>Cancel</button>
                </div>
              ) : (
                <button className="btn danger" type="button" onClick={() => setConfirmRemove(true)}>Remove participant</button>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
