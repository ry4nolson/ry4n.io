import { ogKey, pageSeo } from "~/lib/seo";
import { useLoaderData } from "react-router";
import type { Route } from "./+types/blog";
import { PostList } from "~/components/PostList";
import { getPage } from "~/lib/pages.server";
import { listPosts } from "~/lib/posts.server";

export function loader() {
  const { title, cardTitle, description, headingHtml, html } = getPage("writing");
  return { title, cardTitle, description, headingHtml, html, posts: listPosts() };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return loaderData ? pageSeo(loaderData, ogKey.blog) : [];
}

export default function Blog() {
  const { headingHtml, html, posts } = useLoaderData<typeof loader>();
  return (
    <div className="mx-auto max-w-[1280px] px-5 pt-4 sm:px-10">
      <h1 className="wall text-6xl sm:text-[92px]" dangerouslySetInnerHTML={{ __html: headingHtml }} />
      <div className="copy copy-mono-links mt-6 max-w-2xl space-y-4 text-lg text-ink/75" dangerouslySetInnerHTML={{ __html: html }} />
      <div className="mt-12 border-t border-ink/15">
        {posts.length > 0 ? (
          <PostList posts={posts} />
        ) : (
          <p className="py-10 text-2xl font-extrabold tracking-tight">Nothing yet. The first post is coming. Probably.</p>
        )}
      </div>
    </div>
  );
}
