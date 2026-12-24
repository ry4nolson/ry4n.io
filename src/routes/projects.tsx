import { ogKey, pageSeo } from "~/lib/seo";
import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/projects";
import { getPage } from "~/lib/pages.server";
import { listProjects } from "~/lib/projects.server";

export function loader() {
  const { title, cardTitle, description, headingHtml, html } = getPage("code");
  return { title, cardTitle, description, headingHtml, html, projects: listProjects() };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData ? pageSeo(loaderData, ogKey.projects) : [];
}

export default function Projects() {
  const { headingHtml, html, projects } = useLoaderData<typeof loader>();
  return (
    <div className="mx-auto max-w-[1280px] px-5 pt-4 sm:px-10">
      <h1 className="wall text-6xl sm:text-[92px]" dangerouslySetInnerHTML={{ __html: headingHtml }} />
      <div className="copy mt-6 max-w-2xl space-y-4 text-lg text-ink/75" dangerouslySetInnerHTML={{ __html: html }} />

      <ul className="mt-12 border-t border-ink/15">
        {projects.map((p) => {
          const dead = p.status === "deprecated";
          return (
            <li key={p.slug} className="border-b border-ink/15">
              <Link to={`/projects/${p.slug}`} className="group grid gap-2 py-6 sm:grid-cols-[1fr_1.4fr_auto] sm:items-baseline sm:gap-8">
                <span
                  className={`text-4xl font-extrabold tracking-tight transition group-hover:text-o sm:text-5xl ${
                    dead ? "text-ink/40 line-through decoration-2" : ""
                  }`}
                >
                  {p.title}
                  {p.draft && <span className="kicker ml-2 align-middle text-o-dark">draft</span>}
                </span>
                <span className={dead ? "text-ink/50" : "text-ink/80"}>{p.tagline}</span>
                <span className="kicker text-o-dark">{dead ? "retired" : p.platforms.join(" / ")}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
