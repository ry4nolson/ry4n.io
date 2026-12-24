// build-time og:image cards. writes public/og/<key>.png, 1200x630.
// runs from the vite plugin in vite.config.ts on every build and dev start.
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { TAGS } from "../src/lib/tags";
import { parsePage, parseProject, parseSentence, type Page, type SentencePart } from "../src/lib/content.server";
import { firstParagraph } from "../src/lib/text";

const W = 1200;
const H = 630;
const C = {
  o: "#f26a1b",
  oLight: "#ff9a52",
  oDark: "#c2410c",
  oPale: "#ffd2ad",
  ink: "#141414",
  cream: "#fff4ea",
};

// same as the tiles in src/lib/tags.ts
const TAG_CHIP: Record<string, { bg: string; fg: string; border?: string }> = {
  guitars: { bg: C.ink, fg: C.cream },
  kitchen: { bg: C.o, fg: C.ink },
  pond: { bg: C.oPale, fg: C.ink },
  printing: { bg: C.cream, fg: C.oDark, border: C.o },
  workshop: { bg: C.oLight, fg: C.ink },
  records: { bg: C.ink, fg: C.cream },
  code: { bg: C.oDark, fg: C.cream },
};

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({
  type,
  props: { style, children },
});

function titleSize(t: string): number {
  if (t.length <= 14) return 124;
  if (t.length <= 22) return 104;
  if (t.length <= 34) return 86;
  if (t.length <= 50) return 70;
  return 58;
}

function clip(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s;
}

interface Card {
  draft?: boolean;
  key: string;
  title: string;
  description?: string;
  /** shelf for the chip and ghost word */
  tag?: string;
  /** small mono text after the chip, like "recipe" */
  kind?: string;
  /** big cropped word in the corner; defaults to tag */
  ghost?: string;
  /** replaces the title block (home) */
  custom?: Node;
}

function frame(card: Card): Node {
  const chip = card.tag ? TAG_CHIP[card.tag] : undefined;
  const ghost = card.ghost ?? card.tag;
  const title = card.title.trim();
  const endsPunct = /[.!?,]$/.test(title);

  const top = h("div", { display: "flex", alignItems: "center", gap: 16 }, [
    chip
      ? h(
          "div",
          {
            display: "flex",
            background: chip.bg,
            color: chip.fg,
            ...(chip.border ? { border: `3px solid ${chip.border}` } : {}),
            fontFamily: "Space Mono",
            fontWeight: 700,
            fontSize: 22,
            letterSpacing: 2,
            textTransform: "uppercase",
            padding: "6px 14px",
            borderRadius: 4,
          },
          card.tag
        )
      : null,
    card.kind
      ? h("div", { display: "flex", fontFamily: "Space Mono", fontSize: 22, color: "rgba(20,20,20,0.6)" }, card.kind)
      : null,
  ].filter(Boolean));

  const body =
    card.custom ??
    h("div", { display: "flex", flexDirection: "column", marginTop: 36, maxWidth: 1040 }, [
      h(
        "div",
        {
          display: "block",
          fontFamily: "Bricolage Grotesque",
          fontWeight: 800,
          fontSize: titleSize(title),
          lineHeight: 0.98,
          letterSpacing: -2,
          color: C.ink,
        },
        endsPunct ? title : [title, h("span", { color: C.o }, ".")]
      ),
      card.description
        ? h(
            "div",
            {
              display: "flex",
              marginTop: 28,
              maxWidth: 940,
              fontFamily: "Bricolage Grotesque",
              fontWeight: 400,
              fontSize: 32,
              lineHeight: 1.3,
              color: "rgba(20,20,20,0.72)",
            },
            clip(card.description, 150)
          )
        : null,
    ].filter(Boolean));

  return h(
    "div",
    {
      width: W,
      height: H,
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      position: "relative",
      overflow: "hidden",
      background: C.cream,
      padding: "60px 72px 72px",
    },
    [
      ghost
        ? h(
            "div",
            {
              position: "absolute",
              right: -30,
              bottom: -110,
              display: "flex",
              fontFamily: "Bricolage Grotesque",
              fontWeight: 800,
              fontSize: 340,
              letterSpacing: -12,
              whiteSpace: "nowrap",
              color: "rgba(242,106,27,0.13)",
            },
            ghost
          )
        : null,
      top,
      body,
      h("div", { display: "flex", marginTop: "auto", alignItems: "baseline", justifyContent: "space-between" }, [
        h("div", { display: "flex", fontFamily: "Bricolage Grotesque", fontWeight: 800, fontSize: 44, color: C.o, letterSpacing: -1 }, "ry4n.io"),
        h("div", { display: "flex", fontFamily: "Space Mono", fontSize: 22, color: "rgba(20,20,20,0.55)" }, "ryan olson"),
      ]),
      h("div", { position: "absolute", left: 0, bottom: 0, width: W, height: 18, background: C.o, display: "flex" }),
    ].filter(Boolean)
  );
}

// the hero sentence, orange words and all
function homeSentence(parts: SentencePart[], active?: string): Node {
  const words: Node[] = [];
  for (const { text, tag } of parts) {
    for (const w of text.split(" ").filter(Boolean)) {
      const on = tag && (!active || active === tag);
      const dim = active && tag && active !== tag;
      words.push(
        h(
          "span",
          {
            marginRight: 18,
            color: on ? C.o : dim ? "rgba(20,20,20,0.25)" : active ? "rgba(20,20,20,0.25)" : C.ink,
            ...(active && tag === active ? { background: C.ink, padding: "0 10px" } : {}),
          },
          w
        )
      );
    }
  }
  return h(
    "div",
    {
      display: "flex",
      flexWrap: "wrap",
      marginTop: 28,
      maxWidth: 1060,
      fontFamily: "Bricolage Grotesque",
      fontWeight: 800,
      fontSize: 74,
      lineHeight: 1.02,
      letterSpacing: -2,
    },
    words
  );
}

/** the .md files in a content folder, minus README and _templates */
function contentFiles(root: string, folder: string): { slug: string; file: string; raw: string }[] {
  const dir = path.join(root, "content", folder);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "README.md" && !f.startsWith("_"))
    .map((f) => ({
      slug: f.replace(/\.md$/, ""),
      file: `content/${folder}/${f}`,
      raw: fs.readFileSync(path.join(dir, f), "utf8"),
    }));
}

/** a typo in the frontmatter stops the build here, so say which file it's in */
function parsing<T>(file: string, fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    throw new Error(`can't read ${file}: ${err instanceof Error ? err.message : err}`);
  }
}

function postCards(root: string): Card[] {
  return contentFiles(root, "posts").map(({ slug: fileSlug, file, raw }) => {
    const { data, content } = parsing(file, () => matter(raw));
    const slug = (data.slug as string | undefined) ?? fileSlug;
    const type = data.type === "recipe" || data.type === "log" ? data.type : "post";
    const rawTags = data.tags ?? data.tag;
    const tags: string[] = Array.isArray(rawTags) ? rawTags.map(String) : rawTags ? String(rawTags).split(",").map((s) => s.trim()) : [];
    const tag = tags[0] ?? (type === "recipe" ? "kitchen" : undefined);
    return {
      key: `post-${slug}`,
      draft: data.draft === true,
      title: String(data.title ?? slug),
      description: (data.description as string | undefined) ?? firstParagraph(content),
      tag,
      kind: type === "post" ? undefined : type === "log" ? "build log" : "recipe",
    };
  });
}

function pageCard(page: Page, key: string, ghostOrTag: Pick<Card, "ghost" | "tag">, title = page.cardTitle): Card {
  return { key, title: title ?? page.title, description: page.cardDescription ?? page.description, ...ghostOrTag };
}

function allCards(root: string): Card[] {
  const pages = new Map(contentFiles(root, "pages").map((f) => [f.slug, parsing(f.file, () => parsePage(f.raw))]));
  const page = (name: string): Page => {
    const p = pages.get(name);
    if (!p) throw new Error(`content/pages/${name}.md is missing`);
    return p;
  };
  const sentence = parseSentence(page("home").body);
  const about = page("about");
  const projects = contentFiles(root, "projects").map((f) => parsing(f.file, () => parseProject(f.slug, f.raw)));

  const cards: Card[] = [
    { key: "home", title: "", custom: homeSentence(sentence), ghost: "ryan" },
    // about's card uses the big heading, without the markdown
    pageCard(about, "about", { ghost: "hi" }, String(about.data.heading ?? about.title).replace(/\*\*/g, "")),
    pageCard(page("writing"), "blog", { ghost: "words" }),
    pageCard(page("code"), "code", { tag: "code" }),
    ...TAGS.map((t) => ({ key: `tag-${t.slug}`, title: "", custom: homeSentence(sentence, t.slug), tag: t.slug })),
    ...projects.map((p) => ({
      key: `project-${p.slug}`,
      draft: p.draft,
      title: p.title,
      description: p.tagline,
      tag: "code",
      kind: p.status === "deprecated" ? "retired" : p.platforms.join(" · ").toLowerCase(),
      ghost: p.title.toLowerCase(),
    })),
    ...postCards(root),
  ];
  return cards;
}

export async function generateOgImages(root: string, log = console.log, includeDrafts = false): Promise<number> {
  const font = (pkg: string, file: string) => fs.readFileSync(path.join(root, "node_modules/@fontsource", pkg, "files", file));
  const fonts = [
    { name: "Bricolage Grotesque", data: font("bricolage-grotesque", "bricolage-grotesque-latin-400-normal.woff"), weight: 400 as const, style: "normal" as const },
    { name: "Bricolage Grotesque", data: font("bricolage-grotesque", "bricolage-grotesque-latin-800-normal.woff"), weight: 800 as const, style: "normal" as const },
    { name: "Space Mono", data: font("space-mono", "space-mono-latin-400-normal.woff"), weight: 400 as const, style: "normal" as const },
    { name: "Space Mono", data: font("space-mono", "space-mono-latin-700-normal.woff"), weight: 700 as const, style: "normal" as const },
  ];
  const out = path.join(root, "public/og");
  fs.mkdirSync(out, { recursive: true });
  const cards = allCards(root).filter((card) => {
    if (includeDrafts || !card.draft) return true;
    // an earlier dev run may have left this one behind
    fs.rmSync(path.join(out, `${card.key}.png`), { force: true });
    return false;
  });
  for (const card of cards) {
    const svg = await satori(frame(card) as any, { width: W, height: H, fonts });
    const png = new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().asPng();
    fs.writeFileSync(path.join(out, `${card.key}.png`), png);
  }
  log(`og: wrote ${cards.length} images to public/og`);
  return cards.length;
}
