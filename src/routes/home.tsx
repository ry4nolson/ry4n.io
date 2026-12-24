import { seo, ogKey, pageSeo } from "~/lib/seo";
import { Fragment } from "react";
import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/home";
import { Mosaic, type MosaicItem } from "~/components/Mosaic";
import { formatDate } from "~/components/PostList";
import { listPosts } from "~/lib/posts.server";
import { parseSentence } from "~/lib/content.server";
import { getPage } from "~/lib/pages.server";
import { listActiveProjects } from "~/lib/projects.server";
import { isTag, tagInfo } from "~/lib/tags";

/** the 3d wall gets a tile of its own */
function guitarTile(): MosaicItem {
  const { cardTitle, title, description, data } = getPage("guitars");
  return {
    key: "guitar-wall", href: "/guitars", tag: "guitars", art: "/guitars/row.webp",
    kicker: String(data.kicker ?? "guitars"), title: cardTitle ?? title, blurb: description,
  };
}

export function loader({ request }: Route.LoaderArgs) {
  const t = new URL(request.url).searchParams.get("t");
  const tag = isTag(t) ? t : null;
  const { title, cardTitle, description, body, data } = getPage("home");
  return {
    tag,
    page: { title, cardTitle, description },
    sentence: parseSentence(body),
    aside: data.aside ? String(data.aside) : "",
    hint: data.hint ? String(data.hint) : "",
    posts: listPosts(tag ?? undefined),
    guitars: !tag || tag === "guitars" ? guitarTile() : null,
    projects: !tag || tag === "code" ? listActiveProjects() : [],
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [];
  const { tag, page } = loaderData;
  if (!tag) return pageSeo(page, ogKey.home);
  return seo({
    title: `${tag} · Ryan Olson`,
    cardTitle: `Ryan Olson: ${tag}`,
    description: page.description,
    image: ogKey.tag(tag),
  });
}

// the sentence is in content/pages/home.md. these two filter words get their own look, the rest are orange.
const WORD_STYLE: Record<string, "outline" | "box"> = { workshop: "outline", code: "box" };

function Word({ text, tag, active }: { text: string; tag: string; active: string | null }) {
  const style = WORD_STYLE[tag];
  const on = active === tag;
  const dim = active && !on;
  let cls = "text-o";
  if (style === "outline") cls = "text-transparent [-webkit-text-stroke:2px_#f26a1b]";
  if (style === "box") cls = "bg-o px-[0.12em] text-cream";
  if (on) cls = "bg-ink px-[0.12em] text-o";
  return (
    <Link
      to={on ? "/" : `/?t=${tag}`}
      preventScrollReset
      className={`${cls} transition duration-200 hover:underline hover:decoration-[6px] hover:underline-offset-[10px] ${
        dim ? "opacity-35 hover:opacity-100" : ""
      } ${style === "outline" && on ? "[-webkit-text-stroke:0]" : ""}`}
      aria-current={on ? "true" : undefined}
      title={on ? "show everything" : `show only ${tag}`}
    >
      {text}
    </Link>
  );
}

export default function Home() {
  const { tag, sentence, aside, hint, posts, projects, guitars } = useLoaderData<typeof loader>();

  const postItems: MosaicItem[] = posts.map((p) => ({
    key: `post-${p.slug}`,
    href: `/blog/${p.slug}`,
    tag: p.tags[0] ?? "code",
    kicker: `${p.tags[0] ?? "post"} · ${p.type === "recipe" ? "recipe" : formatDate(p.date).replace(/, \d{4}$/, "")}${p.draft ? " · draft" : ""}`,
    title: p.title,
    blurb: p.description,
    image: p.image,
  }));

  const projectItems: MosaicItem[] = projects.map((p) => ({
    key: `project-${p.slug}`,
    href: `/projects/${p.slug}`,
    tag: "code",
    kicker: `code · ${p.platforms.length > 2 ? "everywhere" : p.platforms.join(" / ").toLowerCase()}${p.draft ? " · draft" : ""}`,
    title: p.title,
    blurb: p.tagline,
  }));

  // weave projects in between posts so code doesn't hog the top
  const items: MosaicItem[] = guitars ? [guitars] : [];
  const maxLen = Math.max(postItems.length, projectItems.length);
  for (let i = 0; i < maxLen; i++) {
    if (postItems[i]) items.push(postItems[i]);
    if (projectItems[i]) items.push(projectItems[i]);
  }

  return (
    <>
      <section className="mx-auto max-w-[1280px] px-5 pb-10 pt-4 sm:px-10">
        <h1 className="wall text-[52px] sm:text-[76px] lg:text-[92px]">
          {sentence.map((part, i) =>
            part.tag ? (
              <Word key={i} text={part.text} tag={part.tag} active={tag} />
            ) : (
              <Fragment key={i}>{part.text}</Fragment>
            )
          )}{" "}
          <span className="align-top text-[22px] font-medium tracking-tight sm:text-[34px]">
            {aside}
          </span>
        </h1>
        <p className="mt-8 font-mono text-xs text-ink/60">
          {tag ? (
            <>
              showing <span className="text-o-dark">{tagInfo(tag).label}</span> ·{" "}
              <Link to="/" preventScrollReset className="underline underline-offset-2 hover:text-o">
                show everything
              </Link>
            </>
          ) : (
            hint
          )}
        </p>
      </section>

      <section className="mx-auto max-w-[1280px] sm:px-10" aria-label={tag ? `${tag} posts` : "everything"}>
        <Mosaic items={items} emptyLabel={tag ? `Nothing on the ${tag} shelf yet. Soon.` : undefined} />
      </section>
    </>
  );
}
