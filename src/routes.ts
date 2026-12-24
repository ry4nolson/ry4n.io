import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("guitars", "routes/guitars.tsx", [route(":guitarSlug", "routes/guitar.tsx")]),
  route("about", "routes/about.tsx"),
  route("projects", "routes/projects.tsx"),
  route("projects/:projectSlug", "routes/project.tsx"),
  route("projects/:projectSlug/changelog", "routes/changelog.tsx"),
  route("blog", "routes/blog.tsx"),
  route("blog/:postSlug", "routes/post.tsx"),
  route("rss.xml", "routes/rss.ts"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
