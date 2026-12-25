import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { Field } from "../../components/Field";
import { GOAL_FIELDS, MAX_VALUES, PARTS, PROJECT_FIELDS, STEP_SLOTS, VALUES } from "../../content/questionnaire";
import { asList, asText } from "../../lib/format";
import type { Goal, ItemKind, Project } from "../../lib/types";
import { Bar } from "./Bar";
import { useSubmission } from "./SubmissionContext";

export function PlanRedirect() {
  const { submission, loading } = useSubmission();
  if (loading) return <Loading />;
  if (submission?.status === "submitted") return <Navigate to="/review" replace />;
  return <Navigate to={`/plan/${Math.min(5, submission?.current_part ?? 0) + 1}`} replace />;
}

export function Loading() {
  return (
    <main className="wrap" style={{ paddingTop: 48 }}>
      <p className="intro" role="status">Loading your plan…</p>
    </main>
  );
}

export function LoadError({ message }: { message: string }) {
  return (
    <main className="wrap" style={{ paddingTop: 48 }}>
      <h2>Something went wrong</h2>
      <p className="intro" role="alert">{message}</p>
    </main>
  );
}

export function Journey() {
  const { part } = useParams();
  const nav = useNavigate();
  const s = useSubmission();
  const idx = Number(part) - 1;

  if (s.loading) return <Loading />;
  if (s.error) return <LoadError message={s.error} />;
  if (s.locked) return <Navigate to="/review" replace />;
  if (!Number.isInteger(idx) || idx < 0 || idx > 5) return <Navigate to="/plan" replace />;

  const P = PARTS[idx];
  const go = (n: number) => {
    s.goToPart(Math.min(5, Math.max(0, n)));
    nav(n > 5 ? "/review" : `/plan/${n + 1}`);
  };

  return (
    <>
      <Bar status={s.saveStatus} />
      <div className="prog" aria-hidden="true">
        {PARTS.map((_, i) => <i key={i} className={i <= idx ? "on" : ""} />)}
      </div>
      <main className="wrap">
        <p className="part">Part {idx + 1} of 6: {P.subtitle}</p>
        <h2>{P.title}</h2>
        <p className="intro">{P.intro}</p>
        {P.kind === "questions" && <QuestionPart idx={idx} />}
        {P.kind === "goals" && <ItemsPart kind="goals" />}
        {P.kind === "projects" && <ItemsPart kind="projects" />}
      </main>
      <nav className="nav">
        {idx > 0 && <button className="btn ghost" type="button" onClick={() => go(idx - 1)}>Back</button>}
        <button className="btn" type="button" onClick={() => go(idx + 1)}>
          {idx < 5 ? "Save and continue" : "Review my answers"}
        </button>
      </nav>
    </>
  );
}

function QuestionPart({ idx }: { idx: number }) {
  const { data, setAnswer } = useSubmission();
  const P = PARTS[idx];
  const vals = asList(data.answers.vals);
  const toggle = (v: string) => {
    if (vals.includes(v)) setAnswer("vals", vals.filter((x) => x !== v));
    else if (vals.length < MAX_VALUES) setAnswer("vals", [...vals, v]);
  };
  return (
    <>
      {P.values && (
        <>
          <span className="lab">
            Which three values matter most to you right now?
            <span className="hint">Pick up to three, or write your own below.</span>
          </span>
          <div className="chips">
            {VALUES.map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={vals.includes(v)} onClick={() => toggle(v)}>{v}</button>
            ))}
          </div>
          <Field label="Your own value" oneLine value={asText(data.answers.valsOwn)} onChange={(v) => setAnswer("valsOwn", v)} maxLength={200} />
        </>
      )}
      {P.questions?.map((q) => (
        <Field key={q.key} label={q.label} hint={q.hint} rows={q.rows} oneLine={q.oneLine} value={asText(data.answers[q.key])} onChange={(v) => setAnswer(q.key, v)} />
      ))}
    </>
  );
}

function ItemsPart({ kind }: { kind: ItemKind }) {
  const { data, addItem, updateItem, removeItem } = useSubmission();
  const fields = kind === "goals" ? GOAL_FIELDS : PROJECT_FIELDS;
  const label = kind === "goals" ? "Goal" : "Project";
  const list = data[kind] as (Goal | Project)[];
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <>
      {list.length === 0 && (
        <p className="blank">{kind === "goals" ? "No goals yet. Add your first one when you are ready." : "No projects yet. Add one if you have something to build."}</p>
      )}
      {list.map((it, i) => {
        const rec = it as unknown as Record<string, unknown>;
        return (
          <section className="card" key={it.id}>
            <div className="ch">
              <h3>{label} {i + 1}</h3>
              {confirming === it.id ? (
                <span className="row">
                  <button className="lnk" type="button" onClick={() => { removeItem(kind, it.id); setConfirming(null); }}>Yes, remove it</button>
                  <button className="lnk" type="button" onClick={() => setConfirming(null)}>Keep it</button>
                </span>
              ) : (
                <button className="lnk" type="button" onClick={() => setConfirming(it.id)}>Remove</button>
              )}
            </div>
            {fields.map((f) => (
              <Field key={f.key} label={f.label} rows={f.rows} value={asText(rec[f.key])} onChange={(v) => updateItem(kind, it.id, { [f.key]: v } as Partial<Goal & Project>)} />
            ))}
            <span className="lab">First steps (up to three)</span>
            {Array.from({ length: STEP_SLOTS }, (_, n) => (
              <input
                key={n}
                className="in"
                aria-label={`First step ${n + 1}`}
                placeholder={`Step ${n + 1}`}
                maxLength={500}
                value={it.steps[n] ?? ""}
                onChange={(e) => {
                  const steps = Array.from({ length: STEP_SLOTS }, (_, k) => it.steps[k] ?? "");
                  steps[n] = e.target.value;
                  updateItem(kind, it.id, { steps });
                }}
              />
            ))}
          </section>
        );
      })}
      <button className="btn ghost" type="button" onClick={() => addItem(kind)}>
        {list.length === 0 ? `Add a ${label.toLowerCase()}` : `Add another ${label.toLowerCase()}`}
      </button>
    </>
  );
}
