import { ogKey, pageSeo } from "~/lib/seo";
import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/about";
import { tagLinks } from "~/components/nav";
import { getPage } from "~/lib/pages.server";

export function loader() {
  const { title, cardTitle, description, headingHtml, html, data } = getPage("about");
  const facts = Object.entries((data.facts ?? {}) as Record<string, unknown>).map(([k, v]) => ({ k, v: String(v) }));
  return { title, cardTitle, description, headingHtml, html, facts };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData ? pageSeo(loaderData, ogKey.about) : [];
}

export default function About() {
  const { headingHtml, html, facts } = useLoaderData<typeof loader>();
  return (
    <div className="mx-auto max-w-[1280px] px-5 pt-4 sm:px-10">
      <h1 className="wall text-6xl sm:text-[92px]" dangerouslySetInnerHTML={{ __html: headingHtml }} />

      <div className="mt-14 grid gap-12 md:grid-cols-[1.4fr_1fr]">
        <div className="copy space-y-6 text-xl leading-relaxed text-ink/85" dangerouslySetInnerHTML={{ __html: html }} />

        {facts.length > 0 && (
          <aside className="h-fit bg-ink p-7 text-cream">
            <dl className="space-y-5">
              {facts.map(({ k, v }) => (
                <div key={k}>
                  <dt className="kicker text-o">{k}</dt>
                  <dd className="mt-1 text-xl font-extrabold tracking-tight">{v}</dd>
                </div>
              ))}
            </dl>
          </aside>
        )}
      </div>

      <section className="mt-20">
        <p className="kicker text-o-dark">the shelves</p>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-1">
          {tagLinks.map((l) => (
            <Link key={l.tag} to={l.to} className="wall text-5xl text-o transition hover:text-ink sm:text-6xl">
              {l.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
