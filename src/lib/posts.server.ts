import { parseMarkdownFile, renderMarkdown, slugFromPath } from "./markdown.server";
import { parseRecipe, type Recipe } from "./recipe";
import { firstParagraph } from "./text";

// every .md in content/posts except README.md and files starting with "_"
const files = import.meta.glob(
  ["/content/posts/*.md", "!/content/posts/README.md", "!/content/posts/_*.md"],
  { query: "?raw", import: "default", eager: true }
) as Record<string, string>;

export type PostType = "post" | "recipe" | "log";

export type { Recipe };

export interface PostMeta {
  slug: string;
  title: string;
  date: string; // YYYY-MM-DD
  description: string;
  tags: string[];
  type: PostType;
  image?: string;
  /** "image: TODO: ..." in frontmatter, shown as a marked placeholder until the photo exists */
  imageTodo?: string;
  featured: boolean;
  draft: boolean;
  readingMinutes: number;
}

export interface Post extends PostMeta {
  html: string;
  recipe?: Recipe;
}

const isTodo = (v: unknown): v is string => typeof v === "string" && /^TODO\b/i.test(v.trim());
const todoText = (v: string) => v.trim().replace(/^TODO:?\s*/i, "");

function toDateString(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string") return value.slice(0, 10);
  return "1970-01-01";
}

function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") return value.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}

const allPosts: Post[] = Object.entries(files)
  .map(([filePath, raw]) => {
    const { data, content } = parseMarkdownFile(raw);
    const slug = (data.slug as string | undefined) ?? slugFromPath(filePath);
    const words = content.split(/\s+/).filter(Boolean).length;
    const type: PostType = data.type === "recipe" || data.type === "log" ? data.type : "post";
    const tags = toStringList(data.tags ?? data.tag);
    return {
      slug,
      title: (data.title as string | undefined) ?? slug,
      date: toDateString(data.date),
      description: (data.description as string | undefined) ?? firstParagraph(content),
      tags: tags.length ? tags : type === "recipe" ? ["kitchen"] : [],
      type,
      image: isTodo(data.image) ? undefined : (data.image as string | undefined),
      imageTodo: isTodo(data.image) ? todoText(data.image) : undefined,
      featured: data.featured === true,
      draft: data.draft === true,
      readingMinutes: Math.max(1, Math.round(words / 230)),
      html: renderMarkdown(content),
      recipe: type === "recipe" ? parseRecipe(data) : undefined,
    };
  })
  .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

function visible(post: Post): boolean {
  return !post.draft || import.meta.env.DEV || import.meta.env.NETLIFY_DEPLOY_PREVIEW === true;
}

export function listPosts(tag?: string): PostMeta[] {
  return allPosts
    .filter(visible)
    .filter((p) => !tag || p.tags.includes(tag))
    .map(({ html: _html, recipe: _recipe, ...meta }) => meta);
}

export function getPost(slug: string): Post | null {
  const post = allPosts.find((p) => p.slug === slug);
  return post && visible(post) ? post : null;
}
