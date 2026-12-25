import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { slugify, type GuideChapter } from "../../lib/guideTypes";
import { Bar } from "../questionnaire/Bar";
import { Prose } from "../guide/Prose";
import { resetGuideCache } from "../guide/useGuide";

type Draft = Pick<GuideChapter, "title" | "summary" | "body" | "published">;

export function AdminGuide() {
  const [chapters, setChapters] = useState<GuideChapter[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("guide_chapters").select("*").order("position");
    if (error) setErr("Could not load the guide. Refresh the page.");
    else setChapters((data ?? []) as GuideChapter[]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  function openChapter(c: GuideChapter) {
    setOpenId(c.id);
    setDraft({ title: c.title, summary: c.summary, body: c.body, published: c.published });
    setPreview(false);
    setMsg("");
    setErr("");
    setConfirmDelete(false);
  }

  async function save() {
    if (!openId || !draft) return;
    setBusy(true);
    setErr("");
    setMsg("");
    const { data, error } = await supabase.from("guide_chapters").update(draft).eq("id", openId).select("id");
    setBusy(false);
    if (error || !data || data.length === 0) {
      setErr("Could not save. Check your connection and try again.");
      return;
    }
    resetGuideCache();
    setMsg("Saved.");
    void load();
  }

  async function add() {
    setBusy(true);
    setErr("");
    const position = (chapters ?? []).reduce((m, c) => Math.max(m, c.position), -1) + 1;
    const title = "New chapter";
    const slug = `${slugify(title)}-${position + 1}`;
    const { data, error } = await supabase.from("guide_chapters").insert({ position, slug, title, summary: "", body: "", published: false }).select("*");
    setBusy(false);
    if (error || !data || data.length === 0) {
      setErr("Could not add a chapter.");
      return;
    }
    await load();
    openChapter(data[0] as GuideChapter);
  }

  async function move(c: GuideChapter, dir: -1 | 1) {
    if (!chapters) return;
    const i = chapters.findIndex((x) => x.id === c.id);
    const other = chapters[i + dir];
    if (!other) return;
    setBusy(true);
    const a = await supabase.from("guide_chapters").update({ position: other.position }).eq("id", c.id);
    const b = await supabase.from("guide_chapters").update({ position: c.position }).eq("id", other.id);
    setBusy(false);
    if (a.error || b.error) setErr("Could not reorder.");
    resetGuideCache();
    void load();
  }

  async function remove() {
    if (!openId) return;
    setBusy(true);
    const { error } = await supabase.from("guide_chapters").delete().eq("id", openId);
    setBusy(false);
    if (error) {
      setErr("Could not delete.");
      return;
    }
    resetGuideCache();
    setOpenId(null);
    setDraft(null);
    void load();
  }

  const open = chapters?.find((c) => c.id === openId);

  return (
    <>
      <Bar wide right={<Link className="lnk" to="/admin">Participants</Link>} />
      <main className="wrap wide" style={{ paddingBottom: 48 }}>
        <p className="part">Admin</p>
        <h2>The guide</h2>
        <p className="intro">Write and edit chapters here. Participants only see chapters marked Published.</p>
        {err && <p className="err" role="alert">{err}</p>}

        <div className="grid2" style={{ alignItems: "start" }}>
          <section className="card">
            <div className="ch"><h3>Chapters</h3></div>
            {!chapters && <p className="blank">Loading…</p>}
            {chapters?.length === 0 && <p className="blank">No chapters yet.</p>}
            <ul className="guide-list">
              {chapters?.map((c, i) => (
                <li key={c.id} style={{ display: "flex", gap: 6, alignItems: "center", borderBottom: "1px solid var(--line)" }}>
                  <button className="lnk" type="button" style={{ flex: 1, textAlign: "left", textDecoration: "none", color: "var(--ink)" }} onClick={() => openChapter(c)} aria-label={`Edit ${c.title}`}>
                    <strong>{i + 1}. {c.title || "Untitled"}</strong>{" "}
                    <span className={`badge${c.published ? " done" : ""}`}>{c.published ? "Published" : "Draft"}</span>
                  </button>
                  <button className="lnk" type="button" disabled={busy || i === 0} onClick={() => void move(c, -1)} aria-label={`Move ${c.title} up`}>Up</button>
                  <button className="lnk" type="button" disabled={busy || i === chapters.length - 1} onClick={() => void move(c, 1)} aria-label={`Move ${c.title} down`}>Down</button>
                </li>
              ))}
            </ul>
            <p style={{ marginTop: 12 }}><button className="btn ghost" type="button" disabled={busy} onClick={() => void add()}>Add a chapter</button></p>
          </section>

          {open && draft && (
            <section className="card">
              <div className="ch">
                <h3>Edit chapter</h3>
                <button className="lnk" type="button" onClick={() => setPreview((p) => !p)}>{preview ? "Back to editing" : "Preview"}</button>
              </div>
              {preview ? (
                <>
                  <h2 style={{ fontSize: "1.8rem" }}>{draft.title}</h2>
                  <Prose text={draft.body} />
                </>
              ) : (
                <>
                  <label className="lab" htmlFor="gt">Title</label>
                  <input id="gt" className="in" value={draft.title} maxLength={200} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                  <label className="lab" htmlFor="gs">Short summary<span className="hint">Shown under the title in the chapter list.</span></label>
                  <input id="gs" className="in" value={draft.summary} maxLength={500} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} />
                  <label className="lab" htmlFor="gb">Chapter text
                    <span className="hint">Leave a blank line between paragraphs. Start a line with ## for a heading, - for bullets, or 1. for a numbered list. Web addresses become links.</span>
                  </label>
                  <textarea id="gb" className="in" rows={18} value={draft.body} maxLength={60000} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
                  <label className="lab" style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <input type="checkbox" checked={draft.published} onChange={(e) => setDraft({ ...draft, published: e.target.checked })} />
                    Published (visible to participants)
                  </label>
                </>
              )}
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn" type="button" disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save chapter"}</button>
                {confirmDelete ? (
                  <>
                    <button className="btn danger" type="button" disabled={busy} onClick={() => void remove()}>Yes, delete it</button>
                    <button className="btn ghost" type="button" onClick={() => setConfirmDelete(false)}>Keep it</button>
                  </>
                ) : (
                  <button className="btn danger" type="button" onClick={() => setConfirmDelete(true)}>Delete</button>
                )}
              </div>
              {msg && <p className="ok" role="status">{msg}</p>}
            </section>
          )}
        </div>
      </main>
    </>
  );
}
