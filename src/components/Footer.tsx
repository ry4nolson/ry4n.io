import { Link, useRouteLoaderData } from "react-router";
import type { loader } from "~/root";
import { pageLinks, tagLinks } from "./nav";

export function Footer() {
  const footer = useRouteLoaderData<typeof loader>("root")?.footer;
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 bg-ink text-cream">
      <div className="mx-auto max-w-[1280px] px-5 py-14 sm:px-10">
        {footer && (
          <>
            <p className="wall text-5xl sm:text-7xl" dangerouslySetInnerHTML={{ __html: footer.headingHtml }} />
            <a
              href={`mailto:${footer.email}`}
              className="mt-4 inline-block font-mono text-lg text-o-light underline decoration-2 underline-offset-4 hover:text-o"
            >
              {footer.email}
            </a>
          </>
        )}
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
        <div className="mt-10 border-t border-cream/15 pt-6 font-mono text-xs text-cream/50 [&_p]:inline">
          © {year} Ryan Olson
          {footer?.html && (
            <>
              {" · "}
              <span dangerouslySetInnerHTML={{ __html: footer.html }} />
            </>
          )}
        </div>
      </div>
    </footer>
  );
}
