import { useState } from "react";
import { data, Link, useLoaderData, useSearchParams } from "react-router";
import { getPost } from "~/lib/posts.server";
import { ogKey, seo } from "~/lib/seo";

// Each row names the corresponding h3 in my-guitars.md and a photo basename.
const rack = [
  ["headless", "the orange headless", "builds"],
  ["silvertone", "the Silvertone", "mods & repairs"],
  ["tele", "the 3d printed Tele", "builds"],
  ["schecter", "schecter omen extreme", "mods & repairs"],
  ["kardinal", "kardinal", "other"],
  ["deco", "the deco build", "builds"],
  ["baritone", "the Texas Beard Company baritone", "builds"],
  ["jag", "the orange and black Jaguar-style body", "projects"],
  ["signed", "the signed Strat", "other"],
  ["bullseye", "the bullseye", "mods & repairs"],
  ["ibanez", "Ibanez GAX70", "mods & repairs"],
  ["legator", "Legator seven-string", "mods & repairs"],
  ["eart", "EART GW2", "mods & repairs"],
  ["xaviere", "Xaviere", "stock"],
  ["luna", "Luna", "stock"],
  ["tagima", "Tagima", "stock"],
  ["bass", "the bass", "other"],
  ["blue", "the dark blue one", "projects"],
  ["splatter", "the dish soap guitar", "projects"],
  ["logo", "the other Texas Beard Company Tele", "projects"],
] as const;

type Id = (typeof rack)[number][0];
const trails: Partial<Record<Id, [Id, string]>> = {
  schecter: ["deco", "where the Invader came from"],
  deco: ["schecter", "where the Invader went"],
  jag: ["tele", "what i built with the parts"],
  tele: ["jag", "where the parts came from"],
  signed: ["bullseye", "the other Zakk guitar"],
  bullseye: ["signed", "the one Zakk signed"],
  baritone: ["logo", "the other Texas Beard Company Tele"],
  logo: ["baritone", "the one i finished"],
};

export function loader() {
  const post = getPost("my-guitars");
  if (!post) throw data("Not found", { status: 404 });

  // Reuse the site's rendered Markdown. Stop at the next heading or closing rule.
  const sections = new Map<string, string>();
  for (const section of post.html.split("<h3>").slice(1)) {
    const [title, body] = section.split("</h3>");
    if (body) sections.set(title, body.split(/<h2>|<hr\s*\/?\s*>/)[0]);
  }
  return rack.map(([id, title, group]) => {
    const photo = `/guitars/collection/${id}.webp`;
    const story = sections.get(title);
    if (!story) throw new Error(`Missing guitar heading: ${title}`);
    const html = story.replace(/<p><img [^>]+><\/p>/g, (p) => p.includes(photo) ? "" : p);
    return { id, title, group, photo, html };
  });
}

export function meta() {
  return seo({
    title: "the guitar rack · Ryan Olson",
    description: "the guitars i play, the ones i built and the stuff behind the vacuum.",
    image: ogKey.tag("guitars"),
    imageUrl: "/guitars/collection/headless.webp",
  });
}

export default function GuitarRack() {
  const guitars = useLoaderData<typeof loader>();
  const [params] = useSearchParams();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const selected = guitars.find((g) => g.id === params.get("guitar"));
  const groups = ["all", ...new Set(guitars.map((g) => g.group))];
  const results = guitars.filter((g) =>
    (filter === "all" || filter === g.group) &&
    (g.title + " " + g.html.replace(/<[^>]*>/g, " ")).toLowerCase().includes(query.trim().toLowerCase())
  );

  if (selected) {
    const trail = trails[selected.id];
    return (
      <article className="mx-auto max-w-[1160px] px-5 pb-16 sm:px-10">
        <Link className="btn-ghost" to="/guitars">← the rack</Link>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <img className="max-h-[75vh] w-full rounded-lg bg-ink/5 object-contain" src={selected.photo} alt={selected.title} />
          <div>
            <h1 className="wall mb-8 text-5xl sm:text-6xl">{selected.title}<span className="text-o">.</span></h1>
            <div className="prose-site" dangerouslySetInnerHTML={{ __html: selected.html }} />
            {trail && <Link className="btn-o mt-8" to={`?guitar=${trail[0]}`}>{trail[1]} →</Link>}
          </div>
        </div>
      </article>
    );
  }

  return (
    <section className="mx-auto max-w-[1280px] px-5 pb-16 sm:px-10">
      <h1 className="wall text-6xl sm:text-[88px]">the guitar rack<span className="text-o">.</span></h1>
      <p className="my-6 max-w-xl text-xl">
        i said i had over a dozen guitars. then i started counting the stuff behind the vacuum.{" "}
        <Link className="underline decoration-o underline-offset-4" to="/blog/my-guitars">read the story</Link>
      </p>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {groups.map((group) => (
          <button key={group} type="button" aria-pressed={filter === group}
            className={filter === group ? "btn" : "btn-ghost"}
            onClick={() => setFilter(group)}>{group}</button>
        ))}
        <input type="search" aria-label="Search guitars and stories" placeholder="search the rack"
          className="w-full rounded-full border border-ink/30 bg-transparent px-4 py-2 sm:ml-auto sm:w-52"
          value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {!results.length && <p role="status">no matches. <button className="underline" onClick={() => {
        setQuery(""); setFilter("all");
      }}>reset filters</button></p>}
      <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 lg:grid-cols-4">
        {results.map((g, i) => (
          <Link key={g.id} className="group" to={`?guitar=${g.id}`}>
            <img src={g.photo} alt="" loading={i < 4 ? "eager" : "lazy"}
              className="aspect-[3/4] w-full rounded-lg bg-ink/5 object-cover object-[50%_72%] group-hover:ring-4 group-hover:ring-o" />
            <h2 className="mt-3 text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">{g.title}</h2>
          </Link>
        ))}
      </div>
    </section>
  );
}
