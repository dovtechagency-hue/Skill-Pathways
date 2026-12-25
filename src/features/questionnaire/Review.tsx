import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PdfButton } from "../pdf/PdfButton";
import { Bar } from "./Bar";
import { LoadError, Loading } from "./Journey";
import { SubmissionView } from "./SubmissionView";
import { useSubmission } from "./SubmissionContext";
import { useAuth } from "../auth/AuthProvider";

export function Review() {
  const s = useSubmission();
  const nav = useNavigate();
  const { user } = useAuth();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (s.loading) return <Loading />;
  if (s.error) return <LoadError message={s.error} />;

  const name = (user?.user_metadata?.full_name as string | undefined) ?? "";

  async function doSubmit() {
    setBusy(true);
    setErr("");
    const e = await s.submit();
    setBusy(false);
    if (e) setErr(e);
    else nav("/done");
  }

  return (
    <>
      <Bar status={s.locked ? undefined : s.saveStatus} />
      <main className="wrap">
        <p className="part">{s.locked ? "Submitted" : "Almost done"}</p>
        <h2>Review your answers</h2>
        <p className="intro">
          {s.locked
            ? "Your answers are submitted and locked. You can still download your PDF."
            : "Read through once more. You can edit any part before you submit."}
        </p>
        <div className="row" style={{ marginBottom: 8 }}>
          <PdfButton name={name || "My plan"} data={s.data} label="Download my PDF" ghost />
        </div>
        <SubmissionView data={s.data} editTo={s.locked ? undefined : (i) => `/plan/${i + 1}`} />
        {err && <p className="err" role="alert">{err}</p>}
      </main>
      {!s.locked && (
        <nav className="nav">
          {asking ? (
            <>
              <button className="btn ghost" type="button" disabled={busy} onClick={() => setAsking(false)}>Not yet</button>
              <button className="btn" type="button" disabled={busy} onClick={() => void doSubmit()}>{busy ? "Submitting…" : "Yes, submit"}</button>
            </>
          ) : (
            <>
              <Link className="btn ghost" to="/plan/6">Back</Link>
              <button className="btn" type="button" onClick={() => setAsking(true)}>Submit</button>
            </>
          )}
        </nav>
      )}
      {asking && !s.locked && (
        <p className="wrap intro" role="status" style={{ position: "fixed", left: 0, right: 0, bottom: 84, textAlign: "center", padding: 0 }}>
          After you submit, your answers lock. Ready?
        </p>
      )}
    </>
  );
}
