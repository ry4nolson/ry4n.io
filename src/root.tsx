import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteError,
  useRouteLoaderData,
} from "react-router";
import { Header } from "~/components/Header";
import { Footer } from "~/components/Footer";
import { getPage } from "~/lib/pages.server";
import { absoluteUrl } from "~/lib/site";
import "~/index.css";

// the footer is on every page, and the 404 can come from any route, so both load here
export function loader() {
  const footer = getPage("footer");
  const notFound = getPage("not-found");
  return {
    footer: { headingHtml: footer.headingHtml, email: String(footer.data.email ?? ""), html: footer.html },
    notFound: { headingHtml: notFound.headingHtml, html: notFound.html },
  };
}

// none of it changes while you click around
export const shouldRevalidate = () => false;

export function links() {
  return [
    { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
    { rel: "alternate", type: "application/rss+xml", title: "Ryan Olson's blog", href: "/rss.xml" },
    { rel: "preconnect", href: "https://fonts.googleapis.com" },
    { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
    {
      rel: "stylesheet",
      href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Space+Mono:wght@400;700&display=swap",
    },
  ];
}

function canonicalPath(pathname: string, search: string): string {
  // the only query that makes a distinct page is the home tag filter
  const t = new URLSearchParams(search).get("t");
  const path = pathname !== "/" ? pathname.replace(/\/+$/, "") : "/";
  return path === "/" && t ? `/?t=${encodeURIComponent(t)}` : path;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname, search } = useLocation();
  const canonical = absoluteUrl(canonicalPath(pathname, search));
  return (
    <html lang="en" className="h-full">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="theme-color" content="#fff4ea" />
        <link rel="canonical" href={canonical} />
        <meta property="og:url" content={canonical} />
        <meta property="og:site_name" content="Ryan Olson" />
        <Meta />
        <Links />
      </head>
      <body className="flex min-h-full flex-col antialiased">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function Root() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  // null if the root loader is what failed
  const notFound = useRouteLoaderData<typeof loader>("root")?.notFound;
  const is404 = isRouteErrorResponse(error) && error.status === 404;

  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-[1280px] px-5 py-20 sm:px-10">
          <p className="kicker text-o-dark">{is404 ? "404" : "error"}</p>
          {is404 && notFound ? (
            <>
              <h1 className="wall mt-4 text-7xl sm:text-[120px]" dangerouslySetInnerHTML={{ __html: notFound.headingHtml }} />
              <div className="copy mt-6 max-w-xl space-y-4 text-lg text-ink/75" dangerouslySetInnerHTML={{ __html: notFound.html }} />
            </>
          ) : (
            // stays in code on purpose: this has to render even when loading content is what broke
            <>
              <h1 className="wall mt-4 text-7xl sm:text-[120px]">
                well, that <span className="text-o">broke.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg text-ink/75">Something went sideways on my end. Try again in a sec.</p>
            </>
          )}
          <Link to="/" className="btn mt-10">
            back to everything
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
