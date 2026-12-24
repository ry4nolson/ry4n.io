import { Link } from "react-router";
import { pageLinks, tagLinks } from "./nav";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 bg-ink text-cream">
      <div className="mx-auto max-w-[1280px] px-5 py-14 sm:px-10">
        <p className="wall text-5xl sm:text-7xl">
          say <span className="text-o">hi.</span>
        </p>
        <a
          href="mailto:hello@ry4nolson.com"
          className="mt-4 inline-block font-mono text-lg text-o-light underline decoration-2 underline-offset-4 hover:text-o"
        >
          hello@ry4nolson.com
        </a>
        <nav className="mt-12 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[13px] text-cream/70" aria-label="Footer navigation">
          {tagLinks.map((l) => (
            <Link key={l.tag} to={l.to} className="hover:text-o">
              {l.label}
            </Link>
          ))}
          {pageLinks.map((l) => (
            <Link key={l.to} to={l.to} className="hover:text-o">
              {l.label}
            </Link>
          ))}
          <a href="https://github.com/ry4nolson" className="hover:text-o">github</a>
          <a href="/rss.xml" className="hover:text-o">rss</a>
        </nav>
        <p className="mt-10 border-t border-cream/15 pt-6 font-mono text-xs text-cream/50">
          © {year} Ryan Olson · built with Claude, steered by me
        </p>
      </div>
    </footer>
  );
}
