import { seo, ogKey } from "~/lib/seo";
import { Link } from "react-router";
import { tagLinks } from "~/components/nav";

export function meta() {
  return seo({
    title: "About · Ryan Olson",
    cardTitle: "About Ryan Olson",
    description: "Guitars, cooking, goldfish, 3D printing, lasers, records, and software since 2010. Who I am and how to say hi.",
    image: ogKey.about,
  });
}

const facts = [
  { k: "writing software since", v: "2010" },
  { k: "builds with", v: "Claude" },
  { k: "favorite color", v: "you can probably guess" },
];

export default function About() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 pt-4 sm:px-10">
      <h1 className="wall text-6xl sm:text-[92px]">
        hi, I'm ryan. I have <span className="text-o">too many hobbies.</span>
      </h1>

      <div className="mt-14 grid gap-12 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6 text-xl leading-relaxed text-ink/85">
          <p>
            I build guitars, cook, keep goldfish in a stock tank, 3D print and laser cut whatever the week calls
            for, spin records, and write software. This site is all of it, in no particular order.
          </p>
          <p>
            I've been writing software professionally since 2010, and for most of that I typed every line myself. These
            days I build with AI and I'm not shy about it. Claude writes a lot of the code now. Fifteen-plus years of
            doing it by hand is how I know what to ask for, what's wrong with what comes back, and what's good enough to
            ship.
          </p>
          <p>
            Most of the software is free and open source.
          </p>
        </div>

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
