import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { timeAgo } from "../../lib/format";
import { PARTS } from "../../content/questionnaire";
import { Bar } from "../questionnaire/Bar";
import { useAuth } from "../auth/AuthProvider";
import { functionErrorMessage } from "./functionsError";

interface Row {
  id: string;
  user_id: string;
  status: "in_progress" | "submitted";
  current_part: number;
  last_saved_at: string;
  profiles: { full_name: string; email: string } | { full_name: string; email: string }[] | null;
  answers: { count: number }[];
  goals: { count: number }[];
  projects: { count: number }[];
}

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);

export function AdminDashboard() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [formErr, setFormErr] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("submissions")
      .select("id,user_id,status,current_part,last_saved_at,profiles(full_name,email),answers(count),goals(count),projects(count)")
      .order("created_at");
    if (error) setErr("Could not load participants. Refresh the page.");
    else setRows(data as unknown as Row[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function add(e: FormEvent) {
    e.preventDefault();
    setFormErr("");
    setMsg("");
    const cleanEmail = email.trim().toLowerCase();
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormErr("Enter a name and a valid email.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.functions.invoke("admin-add-participant", { body: { full_name: name.trim(), email: cleanEmail } });
    setBusy(false);
    if (error) {
      setFormErr(await functionErrorMessage(error, "Could not add this person. Check the setup guide, then try again."));
      return;
    }
    setMsg(`${name.trim()} can now sign in at ${window.location.origin} with ${cleanEmail}.`);
    setName("");
    setEmail("");
    void load();
  }

  const done = rows?.filter((r) => r.status === "submitted").length ?? 0;

  return (
    <>
      <Bar wide right={<><Link className="lnk" to="/admin/guide">Guide</Link><Link className="lnk" to="/plan">My own plan</Link></>} />
      <main className="wrap wide" style={{ paddingBottom: 48 }}>
        <p className="part">Admin</p>
        <h2>Participants</h2>
        <p className="intro">{rows ? `${rows.length} on the list, ${done} submitted.` : "Loading…"}</p>

        <section className="card">
          <div className="ch"><h3>Add a participant</h3></div>
          <form onSubmit={add} noValidate>
            <div className="grid2">
              <div>
                <label className="lab" htmlFor="pn">Name</label>
                <input id="pn" className="in" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
              </div>
              <div>
                <label className="lab" htmlFor="pe">Email</label>
                <input id="pe" className="in" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </div>
            <p className="err" role="alert">{formErr}</p>
            {msg && <p className="ok" role="status">{msg}</p>}
            <button className="btn" type="submit" disabled={busy}>{busy ? "Adding…" : "Add participant"}</button>
          </form>
        </section>

        {err && <p className="err" role="alert">{err}</p>}
        {rows && rows.length > 0 && (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr><th>Name</th><th>Status</th><th>Progress</th><th>Filled in</th><th>Last active</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const p = one(r.profiles);
                  return (
                    <tr key={r.id}>
                      <td>{p?.full_name || "Unnamed"}{r.user_id === user?.id ? " (you)" : ""}<br /><span className="hint">{p?.email}</span></td>
                      <td><span className={`badge${r.status === "submitted" ? " done" : ""}`}>{r.status === "submitted" ? "Submitted" : "In progress"}</span></td>
                      <td>{r.status === "submitted" ? "Complete" : `Part ${Math.min(5, r.current_part) + 1} of ${PARTS.length}`}</td>
                      <td>{r.answers[0]?.count ?? 0} answers, {r.goals[0]?.count ?? 0} goals, {r.projects[0]?.count ?? 0} projects</td>
                      <td>{timeAgo(r.last_saved_at)}</td>
                      <td><Link className="lnk" to={`/admin/${r.id}`}>Open</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
