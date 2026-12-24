import { seo, ogKey } from "~/lib/seo";
import { Link } from "react-router";
import { activeProjects, deprecatedProjects } from "~/lib/projects";

export function meta() {
  return seo({
    title: "Code · Ryan Olson",
    cardTitle: "Code",
    description: "Software I've built: Clumsy, knURLink, Guitloft, The Annex, dutiHEHE, boomont, and one I've retired.",
    image: ogKey.projects,
  });
}

export default function Projects() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pt-4 sm:px-10">
      <h1 className="wall text-6xl sm:text-[92px]">
        the <span className="text-o">code</span> shelf.
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-ink/75">
        Apps and tools I've shipped. Mostly free, mostly open source, mostly for the Mac.
      </p>

      <ul className="mt-12 border-t border-ink/15">
        {[...activeProjects, ...deprecatedProjects].map((p) => {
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
