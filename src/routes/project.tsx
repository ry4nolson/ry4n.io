import { seo, ogKey } from "~/lib/seo";
import { data, Link, useLoaderData } from "react-router";
import type { Route } from "./+types/project";
import { ScreenshotGallery } from "~/components/Lightbox";
import { getProject, projects } from "~/lib/projects";
import { hasChangelog } from "~/lib/changelogs.server";

export function loader({ params }: Route.LoaderArgs) {
  const project = getProject(params.projectSlug);
  if (!project) throw data("Not found", { status: 404 });
  return { slug: project.slug, hasChangelog: hasChangelog(project.slug) };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const project = loaderData ? getProject(loaderData.slug) : undefined;
  if (!project) return [{ title: "Not found · Ryan Olson" }];
  return seo({
    title: `${project.title} · Ryan Olson`,
    cardTitle: project.title,
    description: project.tagline,
    image: ogKey.project(project.slug),
  });
}

export default function ProjectPage() {
  const { slug, hasChangelog } = useLoaderData<typeof loader>();
  const project = getProject(slug)!;
  const dead = project.status === "deprecated";
  const others = projects.filter((p) => p.slug !== slug && p.status === "active");

  return (
    <div className="mx-auto max-w-[1280px] px-5 pt-4 sm:px-10">
      <p className="font-mono text-xs text-ink/60">
        <Link to="/?t=code" className="text-o-dark hover:underline">code</Link> / {project.slug}
      </p>
      <h1 className={`wall mt-4 text-7xl sm:text-[120px] ${dead ? "text-ink/40" : ""}`}>
        {project.title}
        <span className="text-o">.</span>
      </h1>
      <p className="mt-6 max-w-3xl text-2xl leading-snug tracking-tight sm:text-3xl">{project.tagline}</p>

      {dead && project.statusNote && (
        <div className="mt-10 max-w-3xl bg-ink p-6 text-cream">
          <p className="kicker text-o">retired</p>
          <p className="mt-2 text-lg">{project.statusNote}</p>
        </div>
      )}

      {(project.links.length > 0 || hasChangelog) && (
        <div className="mt-10 flex flex-wrap gap-3">
          {project.links.map((link, i) => (
            <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className={i === 0 ? "btn-o" : "btn-ghost"}>
              {link.label} ↗
            </a>
          ))}
          {hasChangelog && (
            <Link to={`/projects/${project.slug}/changelog`} className="btn-ghost">
              changelog
            </Link>
          )}
        </div>
      )}

      <div className="mt-16 grid md:grid-cols-12">
        <section className="bg-o p-8 md:col-span-7">
          <p className="kicker text-ink/70">what it is</p>
          <p className="mt-4 text-xl leading-relaxed">{project.description}</p>
          <p className="mt-6 font-mono text-xs">
            {project.platforms.join(" · ").toLowerCase()} · {project.tags.join(" · ").toLowerCase()}
          </p>
        </section>
        <section className="bg-ink p-8 text-cream md:col-span-5">
          <p className="kicker text-o">{dead ? "what it did" : "what it does"}</p>
          <ul className="mt-4 space-y-3">
            {project.features.map((f) => (
              <li key={f} className="flex gap-3">
                <span className="text-o" aria-hidden>+</span>
                <span className="text-cream/85">{f}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {project.screenshots && project.screenshots.length > 0 && (
        <section className="mt-16">
          <p className="kicker text-o-dark">screenshots</p>
          <div className="mt-4">
            <ScreenshotGallery shots={project.screenshots} title={project.title} />
          </div>
          {project.credits && <p className="mt-4 max-w-3xl font-mono text-xs text-ink/60">{project.credits}</p>}
        </section>
      )}

      <section className="mt-20 border-t border-ink/15 pt-8">
        <p className="kicker text-o-dark">more code</p>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
          {others.map((p) => (
            <Link key={p.slug} to={`/projects/${p.slug}`} className="text-3xl font-extrabold tracking-tight hover:text-o">
              {p.title}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
