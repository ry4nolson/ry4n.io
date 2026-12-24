import { seo, ogKey } from "~/lib/seo";
import { data, Link, useLoaderData } from "react-router";
import type { Route } from "./+types/project";
import { ScreenshotGallery } from "~/components/Lightbox";
import { getProject, listActiveProjects } from "~/lib/projects.server";
import { hasChangelog } from "~/lib/changelogs.server";

export function loader({ params }: Route.LoaderArgs) {
  const project = getProject(params.projectSlug);
  if (!project) throw data("Not found", { status: 404 });
  const others = listActiveProjects()
    .filter((p) => p.slug !== project.slug)
    .map(({ slug, title }) => ({ slug, title }));
  return { project, others, hasChangelog: hasChangelog(project.slug) };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: "Not found · Ryan Olson" }];
  const { project } = loaderData;
  return seo({
    title: `${project.title} · Ryan Olson`,
    cardTitle: project.title,
    description: project.tagline,
    image: ogKey.project(project.slug),
  });
}

export default function ProjectPage() {
  const { project, others, hasChangelog } = useLoaderData<typeof loader>();
  const dead = project.status === "deprecated";
  const specs = [project.platforms, project.tags]
    .filter((list) => list.length > 0)
    .map((list) => list.join(" · ").toLowerCase())
    .join(" · ");

  return (
    <div className="mx-auto max-w-[1280px] px-5 pt-4 sm:px-10">
      <p className="font-mono text-xs text-ink/60">
        <Link to="/?t=code" className="text-o-dark hover:underline">code</Link> / {project.slug}
        {project.draft && <span className="text-o-dark"> · draft, only visible in dev</span>}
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
        <section className={`bg-o p-8 ${project.does ? "md:col-span-7" : "md:col-span-12"}`}>
          <p className="kicker text-ink/70">what it is</p>
          <div className="copy mt-4 space-y-4 text-xl leading-relaxed" dangerouslySetInnerHTML={{ __html: project.introHtml }} />
          <p className="mt-6 font-mono text-xs">{specs}</p>
        </section>
        {project.does && (
          <section className="bg-ink p-8 text-cream md:col-span-5">
            <p className="kicker text-o">{project.does.heading}</p>
            <div className="copy copy-plus mt-4 space-y-3 text-cream/85" dangerouslySetInnerHTML={{ __html: project.does.html }} />
          </section>
        )}
      </div>

      {project.moreHtml && (
        <div className="prose-site mt-16 max-w-3xl" dangerouslySetInnerHTML={{ __html: project.moreHtml }} />
      )}

      {project.screenshots.length > 0 && (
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
