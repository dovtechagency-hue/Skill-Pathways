import type { ReactNode } from "react";

// Turns plain text into a readable page.
// Blank line = new paragraph. "## " = small heading. Lines starting "- " = bullet list.
// Lines starting "1. " = numbered list. Web addresses become links.
const URL_RE = /(https?:\/\/[^\s)]+)/g;

function linkify(text: string): ReactNode[] {
  return text.split(URL_RE).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", wordBreak: "break-all" }}>{part}</a>
    ) : (
      part
    ),
  );
}

export function Prose({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="prose">
      {blocks.map((b, i) => {
        const lines = b.split("\n").map((l) => l.trim());
        if (b.startsWith("## ")) return <h3 key={i}>{b.slice(3)}</h3>;
        if (lines.every((l) => l.startsWith("- "))) {
          return <ul key={i} style={{ paddingLeft: 22, margin: "0 0 16px", listStyle: "disc" }}>{lines.map((l, j) => <li key={j}>{linkify(l.slice(2))}</li>)}</ul>;
        }
        if (lines.every((l) => /^\d+\.\s/.test(l))) {
          return <ol key={i} style={{ paddingLeft: 22, margin: "0 0 16px" }}>{lines.map((l, j) => <li key={j}>{linkify(l.replace(/^\d+\.\s/, ""))}</li>)}</ol>;
        }
        return <p key={i}>{linkify(b)}</p>;
      })}
    </div>
  );
}
