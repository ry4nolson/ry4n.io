import { seo, ogKey } from "~/lib/seo";
import { data, Link, useLoaderData } from "react-router";
import type { Route } from "./+types/changelog";
import { loadChangelog } from "~/lib/changelogs.server";
import { getProject } from "~/lib/projects.server";

export function loader({ params }: Route.LoaderArgs) {
  const changelog = loadChangelog(params.projectSlug);
  if (!changelog) throw data("Not found", { status: 404 });
  const project = getProject(params.projectSlug);
  return { slug: params.projectSlug, projectTitle: project?.title ?? params.projectSlug, ...changelog };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: "Changelog · Ryan Olson" }];
  return seo({
    title: `${loaderData.title ?? "Changelog"} · Ryan Olson`,
    cardTitle: `${loaderData.projectTitle} changelog`,
    description: `What changed in ${loaderData.projectTitle}, release by release.`,
    image: ogKey.project(loaderData.slug),
  });
}

export default function ChangelogPage() {
  const { slug, projectTitle, html } = useLoaderData<typeof loader>();
  return (
    <div className="mx-auto max-w-3xl px-5 pt-4 sm:px-10">
      <p className="font-mono text-xs text-ink/60">
        <Link to="/?t=code" className="text-o-dark hover:underline">code</Link> /{" "}
        <Link to={`/projects/${slug}`} className="text-o-dark hover:underline">{slug}</Link> / changelog
      </p>
      <h1 className="wall mt-4 text-6xl sm:text-7xl">
        {projectTitle} <span className="text-o">changes.</span>
      </h1>
      <article className="prose-site mt-10" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
