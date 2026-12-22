import { seo, ogKey } from "~/lib/seo";
import { Fragment } from "react";
import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/home";
import { Mosaic, type MosaicItem } from "~/components/Mosaic";
import { formatDate } from "~/components/PostList";
import { listPosts } from "~/lib/posts.server";
import { activeProjects } from "~/lib/projects";
import { isTag, tagInfo } from "~/lib/tags";

export function loader({ request }: Route.LoaderArgs) {
  const t = new URL(request.url).searchParams.get("t");
  const tag = isTag(t) ? t : null;
  return { tag, posts: listPosts(tag ?? undefined) };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const tag = loaderData?.tag;
  return seo({
    title: tag ? `${tag} · Ryan Olson` : "Ryan Olson · ry4nolson",
    cardTitle: tag ? `Ryan Olson: ${tag}` : "Ryan Olson",
    description:
      "Ryan Olson builds guitars, cooks, keeps goldfish, prints things, lasers stuff, spins records, and writes software.",
    image: tag ? ogKey.tag(tag) : ogKey.home,
  });
}

// the sentence. tagged chunks are filters.
const SENTENCE: ({ text: string; tag?: string; style?: "outline" | "box" } | string)[] = [
  "ryan builds ",
  { text: "guitars,", tag: "guitars" },
  " ",
  { text: "cooks stuff,", tag: "kitchen" },
  " keeps ",
  { text: "goldfish,", tag: "pond" },
  " ",
  { text: "prints things,", tag: "printing" },
  " ",
  { text: "lasers stuff,", tag: "workshop", style: "outline" },
  " spins ",
  { text: "records", tag: "records" },
  " & writes ",
  { text: "software.", tag: "code", style: "box" },
];

function Word({ text, tag, style, active }: { text: string; tag: string; style?: "outline" | "box"; active: string | null }) {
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
  const { tag, posts } = useLoaderData<typeof loader>();

  const postItems: MosaicItem[] = posts.map((p) => ({
    key: `post-${p.slug}`,
    href: `/blog/${p.slug}`,
    tag: p.tags[0] ?? "code",
    kicker: `${p.tags[0] ?? "post"} · ${p.type === "recipe" ? "recipe" : formatDate(p.date).replace(/, \d{4}$/, "")}${p.draft ? " · draft" : ""}`,
    title: p.title,
    blurb: p.description,
    image: p.image,
  }));

  const projectItems: MosaicItem[] =
    !tag || tag === "code"
      ? activeProjects.map((p) => ({
          key: `project-${p.slug}`,
          href: `/projects/${p.slug}`,
          tag: "code",
          kicker: `code · ${p.platforms.length > 2 ? "everywhere" : p.platforms.join(" / ").toLowerCase()}`,
          title: p.title,
          blurb: p.tagline,
        }))
      : [];

  // weave projects in between posts so code doesn't hog the top
  const items: MosaicItem[] = [];
  const maxLen = Math.max(postItems.length, projectItems.length);
  for (let i = 0; i < maxLen; i++) {
    if (postItems[i]) items.push(postItems[i]);
    if (projectItems[i]) items.push(projectItems[i]);
  }

  return (
    <>
      <section className="mx-auto max-w-[1280px] px-5 pb-10 pt-4 sm:px-10">
        <h1 className="wall text-[52px] sm:text-[76px] lg:text-[92px]">
          {SENTENCE.map((part, i) =>
            typeof part === "string" ? (
              <Fragment key={i}>{part}</Fragment>
            ) : (
              <Word key={i} text={part.text} tag={part.tag!} style={part.style} active={tag} />
            )
          )}{" "}
          <span className="align-top text-[22px] font-medium tracking-tight sm:text-[34px]">
            since 2010, with claude now.
          </span>
        </h1>
        <p className="mt-8 font-mono text-xs text-ink/60">
          {tag ? (
            <>
              {tag === "guitars" && posts.some((post) => post.slug === "my-guitars") && (
                <Link to="/guitars" className="mr-4 font-bold text-o-dark underline underline-offset-2">browse the guitar rack →</Link>
              )}
              showing <span className="text-o-dark">{tagInfo(tag).label}</span> ·{" "}
              <Link to="/" preventScrollReset className="underline underline-offset-2 hover:text-o">
                show everything
              </Link>
            </>
          ) : (
            <>↑ the orange words are filters. click one.</>
          )}
        </p>
      </section>

      <section className="mx-auto max-w-[1280px] sm:px-10" aria-label={tag ? `${tag} posts` : "everything"}>
        <Mosaic items={items} emptyLabel={tag ? `Nothing on the ${tag} shelf yet. Soon.` : undefined} />
      </section>
    </>
  );
}
