import { parseProject, type Project, type ProjectMeta } from "./content.server";
import { SHOW_DRAFTS } from "./drafts";
import { slugFromPath } from "./markdown.server";

// every .md in content/projects except README.md and files starting with "_"
const files = import.meta.glob(
  ["/content/projects/*.md", "!/content/projects/README.md", "!/content/projects/_*.md"],
  { query: "?raw", import: "default", eager: true }
) as Record<string, string>;

/** in `order`, then by title. drafts depend on ./drafts */
const projects: Project[] = Object.entries(files)
  .map(([filePath, raw]) => parseProject(slugFromPath(filePath), raw))
  .filter((p) => SHOW_DRAFTS || !p.draft)
  .sort((a, b) => (a.order === b.order ? a.title.localeCompare(b.title) : a.order - b.order));

/** just what the tiles and lists need. live ones first, then the retired ones */
export function listProjects(): ProjectMeta[] {
  const metas = projects.map(({ slug, title, tagline, order, platforms, tags, status, draft }) => ({
    slug, title, tagline, order, platforms, tags, status, draft,
  }));
  return [...metas.filter((p) => p.status === "active"), ...metas.filter((p) => p.status === "deprecated")];
}

export function listActiveProjects(): ProjectMeta[] {
  return listProjects().filter((p) => p.status === "active");
}

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}
