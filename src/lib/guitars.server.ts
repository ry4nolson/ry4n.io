import { SPEC_NAMES } from "~/guitars/names";
import { SHOW_DRAFTS } from "./drafts";
import { parseMarkdownFile, renderMarkdown, slugFromPath } from "./markdown.server";
import { getPost } from "./posts.server";

// every .md in content/guitars except README.md and files starting with "_"
const files = import.meta.glob(
  ["/content/guitars/*.md", "!/content/guitars/README.md", "!/content/guitars/_*.md"],
  { query: "?raw", import: "default", eager: true }
) as Record<string, string>;

export const BACKDROPS = ["orange", "light", "pale", "dark", "black", "cream"] as const;
export type Backdrop = (typeof BACKDROPS)[number];

export interface GuitarMeta {
  slug: string;
  title: string;
  blurb: string;
  shelves: string[];
  backdrop: Backdrop;
  draft: boolean;
}

export interface GuitarPart {
  at: string;
  label: string;
  note?: string;
  guitar?: string;
}

export interface Guitar extends GuitarMeta {
  parts: GuitarPart[];
  photos: { src: string; alt: string }[];
  related?: { guitar: string; label: string };
  post?: string;
  html: string;
}

const text = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : String(v));
type Row = Record<string, unknown>;
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((r) => r && typeof r === "object") : []);

const guitars = Object.entries(files)
  .map(([filePath, raw]) => {
    const slug = slugFromPath(filePath);
    const { data, content } = parseMarkdownFile(raw);
    if (!SPEC_NAMES.includes(slug)) throw new Error(`content/guitars/${slug}.md has no 3d model. add "${slug}" to src/guitars/specs.ts`);
    const related = data.related as Row | undefined;
    const guitar: Guitar & { order: number } = {
      slug,
      title: text(data.title) ?? slug,
      blurb: text(data.blurb) ?? "",
      shelves: Array.isArray(data.shelves) ? data.shelves.map(String) : [],
      backdrop: BACKDROPS.find((b) => b === data.backdrop) ?? "cream",
      draft: data.draft === true,
      order: typeof data.order === "number" ? data.order : Infinity,
      parts: rows(data.parts)
        .filter((p) => p.at && p.label)
        .map((p) => ({ at: String(p.at), label: String(p.label), note: text(p.note), guitar: text(p.guitar) })),
      photos: rows(data.photos).filter((p) => p.src).map((p) => ({ src: String(p.src), alt: String(p.alt ?? "") })),
      related: related?.guitar ? { guitar: String(related.guitar), label: String(related.label ?? related.guitar) } : undefined,
      post: text(data.post),
      html: renderMarkdown(content),
    };
    return guitar;
  })
  .filter((g) => SHOW_DRAFTS || !g.draft)
  .sort((a, b) => (a.order === b.order ? a.title.localeCompare(b.title) : a.order - b.order));

const exists = (slug: string) => guitars.some((g) => g.slug === slug);

export function listGuitars(): GuitarMeta[] {
  return guitars.map(({ slug, title, blurb, shelves, backdrop, draft }) => ({ slug, title, blurb, shelves, backdrop, draft }));
}

/** links to things that aren't published get dropped, so nothing 404s */
export function getGuitar(slug: string): Guitar | undefined {
  const g = guitars.find((x) => x.slug === slug);
  if (!g) return undefined;
  return {
    ...g,
    parts: g.parts.map((p) => (p.guitar && !exists(p.guitar) ? { ...p, guitar: undefined } : p)),
    related: g.related && exists(g.related.guitar) ? g.related : undefined,
    post: g.post && getPost(g.post) ? g.post : undefined,
  };
}
