import { data, Link, useLoaderData, useOutletContext } from "react-router";
import type { Route } from "./+types/guitar";
import type { StageContext } from "./guitars";
import { guitarPages } from "~/lib/guitarPages";
import { getGuitar } from "~/lib/guitars.server";
import { seo } from "~/lib/seo";

export function loader({ params }: Route.LoaderArgs) {
  const guitar = getGuitar(params.guitarSlug);
  if (!guitar) throw data("Not found", { status: 404 });
  return { guitar };
}

/** the wall already has the words, so tapping one doesn't wait on the network */
export async function clientLoader({ params, serverLoader }: Route.ClientLoaderArgs) {
  const guitar = guitarPages.get(params.guitarSlug);
  return guitar ? { guitar } : await serverLoader();
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: "Not found · Ryan Olson" }];
  const { guitar } = loaderData;
  return seo({
    title: `${guitar.title} · Ryan Olson`,
    cardTitle: guitar.title,
    description: guitar.blurb,
    image: "tag-guitars",
    imageUrl: guitar.photos[0]?.src,
  });
}

export default function GuitarPage() {
  const { guitar } = useLoaderData<typeof loader>();
  const { part, look, live, flat, next, prev } = useOutletContext<StageContext>();

  return (
    <article className="relative bg-cream px-5 py-10 sm:px-10 lg:col-start-2 lg:row-start-1 lg:min-h-[100svh]">
      {guitar.draft && <p className="font-mono text-xs text-o-dark">draft, only visible in dev</p>}
      {flat && <Link to="/guitars" className="btn mb-6">← the wall</Link>}
      <h1 className="wall text-5xl sm:text-6xl xl:text-7xl">
        {guitar.title}
        <span className="text-o">.</span>
      </h1>
      <div className="copy mt-6 max-w-xl space-y-4 text-lg leading-relaxed text-ink/85" dangerouslySetInnerHTML={{ __html: guitar.html }} />
      {guitar.post && (
        <Link to={`/blog/${guitar.post}`} className="mt-4 inline-block font-semibold text-o-dark underline decoration-2 underline-offset-4 hover:text-o">
          read the whole story
        </Link>
      )}

      {guitar.parts.length > 0 && (
        <ul className="mt-10 max-w-xl border-t border-ink/15">
          {guitar.parts.map((p) => {
            const on = part === p.at;
            const inner = (
              <>
                <span className={`block text-xl font-extrabold tracking-tight ${on ? "text-o" : ""}`}>{p.label}</span>
                {p.note && <span className="mt-0.5 block text-ink/75">{p.note}</span>}
              </>
            );
            return (
              <li key={p.at} className="border-b border-ink/15 py-3">
                {live ? (
                  <button
                    type="button"
                    aria-pressed={on}
                    className="block w-full text-left transition hover:text-o"
                    onClick={() => {
                      look(on ? null : p.at);
                      // on a phone the guitar is up above
                      if (!window.matchMedia("(min-width: 1024px)").matches) window.scrollTo({ top: 60 });
                    }}
                  >
                    {inner}
                  </button>
                ) : (
                  inner
                )}
                {p.guitar && (
                  <Link to={`/guitars/${p.guitar}`} className="mt-1 inline-block font-mono text-sm text-o-dark underline underline-offset-2 hover:text-o">
                    go see it →
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {guitar.photos.length > 0 && (
        <div className="mt-10">
          <p className="kicker text-o-dark">the real one</p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            {guitar.photos.map((p) => (
              <a key={p.src} href={p.src} target="_blank" rel="noopener noreferrer" className="block transition hover:opacity-80">
                <img src={p.src} alt={p.alt} loading="lazy" className="h-60 w-auto rounded-xl" />
              </a>
            ))}
          </div>
        </div>
      )}

      {guitar.related && (
        <Link to={`/guitars/${guitar.related.guitar}`} className="btn-o mt-10">
          {guitar.related.label} →
        </Link>
      )}

      <nav className="mt-12 flex justify-between gap-6 border-t border-ink/15 pt-5 font-bold leading-tight" aria-label="more guitars">
        <Link to={`/guitars/${prev.slug}`} className="hover:text-o">← {prev.title}</Link>
        <Link to={`/guitars/${next.slug}`} className="text-right hover:text-o">{next.title} →</Link>
      </nav>
    </article>
  );
}
