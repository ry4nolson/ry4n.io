import { parsePage, type Page } from "./content.server";
import { slugFromPath } from "./markdown.server";

const files = import.meta.glob(["/content/pages/*.md", "!/content/pages/README.md"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const pages = new Map(Object.entries(files).map(([filePath, raw]) => [slugFromPath(filePath), parsePage(raw)]));

export type PageName = "home" | "about" | "code" | "writing" | "footer" | "guitars" | "not-found";

export function getPage(name: PageName): Page {
  const page = pages.get(name);
  if (!page) throw new Error(`content/pages/${name}.md is missing`);
  return page;
}
