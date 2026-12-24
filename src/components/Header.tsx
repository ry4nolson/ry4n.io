import { useState } from "react";
import { Link, NavLink, useLocation, useSearchParams } from "react-router";
import { Logo } from "./Logo";
import { pageLinks, tagLinks } from "./nav";

export function Header() {
  const [open, setOpen] = useState(false);
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const activeTag = pathname === "/" ? params.get("t") : null;

  const tagClass = (tag: string) =>
    `transition hover:text-o ${activeTag === tag ? "text-o underline decoration-2 underline-offset-4" : ""}`;
  const pageClass = ({ isActive }: { isActive: boolean }) =>
    `transition hover:text-o ${isActive ? "text-o underline decoration-2 underline-offset-4" : ""}`;

  return (
    <header className="relative z-50">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between px-5 py-5 sm:px-10">
        <Link to="/" aria-label="ry4n, home" className="transition hover:text-o">
          <Logo className="h-9 w-auto" />
        </Link>

        <nav className="hidden items-center gap-5 font-mono text-[13px] lg:flex" aria-label="Main navigation">
          <Link to="/" preventScrollReset className={tagClass("__all") + (pathname === "/" && !activeTag ? " text-o" : "")}>
            everything
          </Link>
          {tagLinks.map((l) => (
            <Link key={l.tag} to={l.to} preventScrollReset className={tagClass(l.tag)}>
              {l.label}
            </Link>
          ))}
          <span className="h-4 w-px bg-ink/20" aria-hidden />
          {pageLinks.map((l) => (
            <NavLink key={l.to} to={l.to} className={pageClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          className="font-mono text-sm font-bold lg:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
        >
          {open ? "close" : "menu"}
        </button>
      </div>

      {open && (
        <nav
          className="absolute inset-x-0 top-full grid grid-cols-2 gap-x-6 gap-y-3 bg-ink px-5 py-6 font-mono text-sm text-cream lg:hidden"
          aria-label="Mobile navigation"
        >
          <Link to="/" onClick={() => setOpen(false)}>everything</Link>
          {tagLinks.map((l) => (
            <Link key={l.tag} to={l.to} onClick={() => setOpen(false)} className="text-o-light">
              {l.label}
            </Link>
          ))}
          {pageLinks.map((l) => (
            <Link key={l.to} to={l.to} onClick={() => setOpen(false)}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
