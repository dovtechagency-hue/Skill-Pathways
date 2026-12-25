import { Link } from "react-router-dom";
import { GOAL_FIELDS, PARTS, PROJECT_FIELDS } from "../../content/questionnaire";
import { asList, asText, cleanSteps } from "../../lib/format";
import type { Goal, Project, SubmissionData } from "../../lib/types";

function A({ text }: { text: string }) {
  return text.trim() ? <p>{text}</p> : <p className="blank">Left blank</p>;
}

const isEmpty = (rec: Record<string, unknown>, keys: readonly string[], steps: string[]) =>
  keys.every((k) => !asText(rec[k]).trim()) && cleanSteps(steps).length === 0;

/** Read-only view of a full plan. Used on the review screen and in the admin area. */
export function SubmissionView({ data, editTo }: { data: SubmissionData; editTo?: (part: number) => string }) {
  const goals = data.goals.filter((g) => !isEmpty(g as unknown as Record<string, unknown>, GOAL_FIELDS.map((f) => f.key), g.steps));
  const projects = data.projects.filter((p) => !isEmpty(p as unknown as Record<string, unknown>, PROJECT_FIELDS.map((f) => f.key), p.steps));

  return (
    <>
      {PARTS.map((P, i) => (
        <section className="card rv" key={P.title}>
          <div className="ch">
            <h3>{P.title}</h3>
            {editTo && <Link className="lnk" to={editTo(i)}>Edit</Link>}
          </div>
          {P.kind === "questions" && (
            <>
              {P.values && (
                <>
                  <h4>Your values</h4>
                  <A text={[...asList(data.answers.vals), asText(data.answers.valsOwn)].filter((x) => x.trim()).join(", ")} />
                </>
              )}
              {P.questions?.map((q) => (
                <div key={q.key}>
                  <h4>{q.label}</h4>
                  <A text={asText(data.answers[q.key])} />
                </div>
              ))}
            </>
          )}
          {P.kind === "goals" && (goals.length ? goals.map((g, n) => <ItemBlock key={g.id} n={n + 1} label="Goal" item={g} fields={GOAL_FIELDS} />) : <p className="blank">No goals added</p>)}
          {P.kind === "projects" && (projects.length ? projects.map((p, n) => <ItemBlock key={p.id} n={n + 1} label="Project" item={p} fields={PROJECT_FIELDS} />) : <p className="blank">No projects added</p>)}
        </section>
      ))}
    </>
  );
}

function ItemBlock({ n, label, item, fields }: { n: number; label: string; item: Goal | Project; fields: readonly { key: string; label: string }[] }) {
  const rec = item as unknown as Record<string, unknown>;
  const steps = cleanSteps(item.steps);
  return (
    <div style={{ borderTop: n > 1 ? "1px solid var(--line)" : undefined, paddingTop: n > 1 ? 12 : 0, marginTop: n > 1 ? 12 : 0 }}>
      <h4 style={{ textTransform: "uppercase", letterSpacing: ".04em" }}>{label} {n}</h4>
      {fields.map((f) => (
        <div key={f.key}>
          <h4>{f.label}</h4>
          <A text={asText(rec[f.key])} />
        </div>
      ))}
      <h4>First steps</h4>
      {steps.length ? <ul style={{ margin: "6px 0 14px", paddingLeft: 20 }}>{steps.map((s, i) => <li key={i}>{s}</li>)}</ul> : <p className="blank">Left blank</p>}
    </div>
  );
}
