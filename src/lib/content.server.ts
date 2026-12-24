// turns the files in content/projects and content/pages into data.
// no import.meta.glob in here, og/generate.ts uses it too.
import { marked } from "marked";
import { parseMarkdownFile, renderInline, renderMarkdown } from "./markdown.server";

export type ProjectStatus = "active" | "deprecated";

export interface ProjectLink {
  label: string;
  href: string;
}

export interface Screenshot {
  src: string;
  alt: string;
}

export interface ProjectMeta {
  slug: string;
  title: string;
  /** one-liner for cards */
  tagline: string;
  /** lower comes first */
  order: number;
  platforms: string[];
  tags: string[];
  status: ProjectStatus;
  draft: boolean;
}

export interface Project extends ProjectMeta {
  /** shown on deprecated projects */
  statusNote?: string;
  links: ProjectLink[];
  screenshots: Screenshot[];
  /** small print under the screenshots, for other people's work that needs a credit */
  credits?: string;
  /** body text before the first ## heading */
  introHtml: string;
  /** the "## what it does" section */
  does?: { heading: string; html: string };
  /** every other ## section */
  moreHtml: string;
}

export interface Page {
  title: string;
  cardTitle?: string;
  description: string;
  cardDescription?: string;
  /** inline html, bold words are the orange ones */
  headingHtml: string;
  html: string;
  /** raw body and frontmatter, for the pages that need something extra */
  body: string;
  data: Record<string, unknown>;
}

export interface SentencePart {
  text: string;
  /** set when the words link to /?t=<tag> */
  tag?: string;
}

const text = (v: unknown): string | undefined => (v === undefined || v === null || v === "" ? undefined : String(v));

function stringList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String);
  return typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

/** keeps the list entries that have every key */
function records<K extends string>(v: unknown, keys: K[]): Record<K, string>[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((row) => row && keys.every((k) => row[k] !== undefined && row[k] !== null))
    .map((row) => Object.fromEntries(keys.map((k) => [k, String(row[k])])) as Record<K, string>);
}

export function parseProject(slug: string, raw: string): Project {
  const { data, content } = parseMarkdownFile(raw);

  // split on real ## headings, not lines inside a code block that look like one
  let intro = "";
  const sections: { heading: string; raw: string; body: string }[] = [];
  for (const token of marked.lexer(content)) {
    if (token.type === "heading" && token.depth === 2) sections.push({ heading: token.text, raw: token.raw, body: "" });
    else if (sections.length) sections[sections.length - 1].body += token.raw;
    else intro += token.raw;
  }
  const does = sections.find((s) => /^what it (does|did)$/i.test(s.heading.trim()));
  const more = sections.filter((s) => s !== does);

  return {
    slug,
    title: text(data.title) ?? slug,
    tagline: text(data.tagline) ?? "",
    order: typeof data.order === "number" ? data.order : Infinity,
    platforms: stringList(data.platforms),
    tags: stringList(data.tags),
    status: data.status === "deprecated" ? "deprecated" : "active",
    draft: data.draft === true,
    statusNote: text(data.statusNote),
    links: records(data.links, ["label", "href"]),
    screenshots: records(data.screenshots, ["src", "alt"]),
    credits: text(data.credits),
    introHtml: renderMarkdown(intro),
    does: does && { heading: does.heading, html: renderMarkdown(does.body) },
    moreHtml: renderMarkdown(more.map((s) => s.raw + s.body).join("\n")),
  };
}

export function parsePage(raw: string): Page {
  const { data, content } = parseMarkdownFile(raw);
  return {
    title: text(data.title) ?? "Ryan Olson",
    cardTitle: text(data.cardTitle),
    description: text(data.description) ?? "",
    cardDescription: text(data.cardDescription),
    headingHtml: renderInline(text(data.heading) ?? ""),
    html: renderMarkdown(content),
    body: content,
    data,
  };
}

/** the home page sentence: plain words, and links that are filters */
export function parseSentence(markdown: string): SentencePart[] {
  const paragraph = marked.lexer(markdown).find((t) => t.type === "paragraph");
  if (!paragraph || !("tokens" in paragraph)) return [];
  return (paragraph.tokens ?? []).map((t) => ({
    text: ("text" in t ? String(t.text) : t.raw).replace(/\s+/g, " "),
    tag: t.type === "link" ? /[?&]t=([\w-]+)/.exec(t.href)?.[1] : undefined,
  }));
}
