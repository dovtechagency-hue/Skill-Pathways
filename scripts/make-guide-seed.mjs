// Turns supabase/seed/guide-draft.json into the SQL that is appended to 0002_guide.sql.
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync("supabase/seed/guide-draft.json", "utf8"));
const q = (s) => {
  if (s.includes("$g$")) throw new Error("text contains $g$");
  return `$g$${s}$g$`;
};
console.log(
  "insert into public.guide_chapters (position, slug, title, summary, body, published) values\n" +
    rows.map((r, i) => `  (${i}, ${q(r.slug)}, ${q(r.title)}, ${q(r.summary)}, ${q(r.body)}, false)`).join(",\n") +
    "\non conflict (slug) do nothing;",
);
