import { listPosts } from "~/lib/posts.server";
import { projects } from "~/lib/projects";
import { listChangelogSlugs } from "~/lib/changelogs.server";
import { TAGS } from "~/lib/tags";
import { absoluteUrl } from "~/lib/site";

export function loader() {
  const posts = listPosts().filter((p) => !p.draft);
  const entries: { path: string; lastmod?: string }[] = [
    { path: "/", lastmod: posts[0]?.date },
    ...TAGS.map((t) => ({ path: `/?t=${t.slug}` })),
    ...(posts.some((post) => post.slug === "my-guitars") ? [{ path: "/guitars" }] : []),
    { path: "/about" },
    { path: "/blog", lastmod: posts[0]?.date },
    ...posts.map((p) => ({ path: `/blog/${p.slug}`, lastmod: p.date })),
    { path: "/projects" },
    ...projects.map((p) => ({ path: `/projects/${p.slug}` })),
    ...listChangelogSlugs().map((s) => ({ path: `/projects/${s}/changelog` })),
  ];

  const urls = entries
    .map(
      (e) =>
        `  <url><loc>${absoluteUrl(e.path).replace(/&/g, "&amp;")}</loc>${
          e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""
        }</url>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
