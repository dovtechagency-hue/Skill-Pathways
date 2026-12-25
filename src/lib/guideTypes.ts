export interface GuideChapter {
  id: string;
  position: number;
  slug: string;
  title: string;
  summary: string;
  body: string;
  published: boolean;
}

export const slugify = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "chapter";
