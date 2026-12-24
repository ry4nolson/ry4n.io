import matter from "gray-matter";
import { marked } from "marked";
import { parseTabBlock } from "./tab";

marked.setOptions({ gfm: true, breaks: false });

// ```tab fences hold yaml. they become a placeholder the post page swaps for the interactive player.
marked.use({
  renderer: {
    code({ text, lang }) {
      if (lang?.trim() !== "tab") return false;
      const { data } = matter(`---\n${text}\n---\n`);
      const block = parseTabBlock(data as Record<string, unknown>);
      return `<div data-tab="${encodeURIComponent(JSON.stringify(block))}"></div>\n`;
    },
  },
});

export function renderMarkdown(markdown: string): string {
  const result = marked.parse(markdown);
  if (typeof result === "string") return result;
  throw new Error("Unexpected async markdown rendering");
}

/** one line, no wrapping <p>. for headings */
export function renderInline(markdown: string): string {
  return marked.parseInline(markdown, { async: false });
}

export function parseMarkdownFile(raw: string) {
  const { data, content } = matter(raw);
  return { data: data as Record<string, unknown>, content: content.trim() };
}

/** "content/posts/hello-world.md" -> "hello-world" */
export function slugFromPath(filePath: string): string {
  return filePath.split("/").pop()!.replace(/\.md$/, "");
}
