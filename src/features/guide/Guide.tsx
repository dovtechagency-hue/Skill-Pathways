import { Link, Navigate, useParams } from "react-router-dom";
import { Bar } from "../questionnaire/Bar";
import { Prose } from "./Prose";
import { usePublishedChapters } from "./useGuide";

export function GuideIndex() {
  const { chapters, error } = usePublishedChapters();
  if (error) return <Navigate to="/plan" replace />;
  if (!chapters) return <main className="wrap" style={{ paddingTop: 48 }}><p className="intro" role="status">Loading…</p></main>;
  if (chapters.length === 0) return <Navigate to="/plan" replace />;
  return (
    <>
      <Bar right={<Link className="lnk" to="/plan">My plan</Link>} />
      <main className="wrap">
        <p className="part">The guide</p>
        <h2>Before you build</h2>
        <p className="intro">Read at your own pace. Come back any time.</p>
        <ul className="guide-list">
          {chapters.map((c, i) => (
            <li key={c.id}>
              <Link to={`/guide/${c.slug}`}>
                <strong>{i + 1}. {c.title}</strong>
                <span className="hint">{c.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

export function GuideChapterPage() {
  const { slug } = useParams();
  const { chapters, error } = usePublishedChapters();
  if (error) return <Navigate to="/plan" replace />;
  if (!chapters) return <main className="wrap" style={{ paddingTop: 48 }}><p className="intro" role="status">Loading…</p></main>;
  const i = chapters.findIndex((c) => c.slug === slug);
  if (i < 0) return <Navigate to="/guide" replace />;
  const c = chapters[i];
  const prev = chapters[i - 1];
  const next = chapters[i + 1];
  return (
    <>
      <Bar right={<Link className="lnk" to="/guide">All chapters</Link>} />
      <main className="wrap">
        <p className="part">Chapter {i + 1} of {chapters.length}</p>
        <h2>{c.title}</h2>
        <Prose text={c.body} />
      </main>
      <nav className="nav">
        {prev ? <Link className="btn ghost" to={`/guide/${prev.slug}`}>Previous</Link> : <Link className="btn ghost" to="/guide">All chapters</Link>}
        {next ? <Link className="btn" to={`/guide/${next.slug}`}>Next chapter</Link> : <Link className="btn" to="/plan">Back to my plan</Link>}
      </nav>
    </>
  );
}
