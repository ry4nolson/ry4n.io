import { seo, ogKey } from "~/lib/seo";
import { data, Link, useLoaderData } from "react-router";
import type { Route } from "./+types/post";
import { formatDate } from "~/components/PostList";
import { PhotoTodo, RecipeCard } from "~/components/RecipeCard";
import { splitTabBlocks, TabBlockView } from "~/components/TabPlayer";
import { getPost } from "~/lib/posts.server";
import { tagInfo } from "~/lib/tags";

export function loader({ params }: Route.LoaderArgs) {
  const post = getPost(params.postSlug);
  if (!post) throw data("Not found", { status: 404 });
  return { post };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: "Not found · Ryan Olson" }];
  const { post } = loaderData;
  const tags = seo({
    title: `${post.title} · Ryan Olson`,
    cardTitle: post.title,
    description: post.description,
    image: ogKey.post(post.slug),
    imageUrl: post.image,
    type: "article",
  });
  return [...tags, { property: "article:published_time", content: post.date }];
}

export default function PostPage() {
  const { post } = useLoaderData<typeof loader>();
  const tag = post.tags[0];
  const interactive = !!post.recipe && post.recipe.steps.length > 0;
  const legacy = post.recipe && !interactive ? post.recipe : null;
  // plain posts read in one centered column. recipes keep the wide layout for the card.
  const narrow = !post.recipe;

  return (
    <article className={`mx-auto px-5 pt-4 sm:px-10 ${narrow ? "max-w-[860px]" : "max-w-[1280px]"}`}>
      <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-ink/60">
        {tag && (
          <Link to={`/?t=${tag}`} className={`kicker rounded-sm px-1.5 py-0.5 ${tagInfo(tag).tile}`}>
            {tag}
          </Link>
        )}
        <time dateTime={post.date}>{formatDate(post.date)}</time>
        <span>·</span>
        <span>{post.type === "recipe" ? "recipe" : `${post.readingMinutes} min read`}</span>
        {post.draft && <span className="text-o-dark">· draft, only visible in dev</span>}
      </div>

      <h1 className={`wall mt-5 text-6xl ${narrow ? "sm:text-[76px]" : "max-w-5xl sm:text-[88px]"}`}>
        {post.title}
        <span className="text-o">.</span>
      </h1>

      {post.image && <img src={post.image} alt="" className="mt-10 max-h-[560px] w-full object-cover" />}
      {!post.image && post.imageTodo && (
        <div className="mt-10">
          <PhotoTodo text={post.imageTodo} tall />
        </div>
      )}

      {interactive && post.recipe && (
        <>
          {post.description && <p className="mt-8 max-w-3xl text-xl leading-8 text-ink/80">{post.description}</p>}
          <RecipeCard slug={post.slug} recipe={post.recipe} />
          {post.html && <p className="kicker mt-16 text-o-dark">notes</p>}
        </>
      )}

      <div className={`${interactive ? "mt-4" : "mt-12"} grid grid-cols-[minmax(0,1fr)] gap-10 ${legacy ? "lg:grid-cols-[340px_minmax(0,1fr)]" : ""}`}>
        {legacy && (
          <aside className="h-fit bg-o p-7 lg:sticky lg:top-6">
            <p className="kicker text-ink/70">the recipe</p>
            <dl className="mt-4 grid grid-cols-2 gap-4 font-mono text-sm">
              {legacy.yield && (
                <div>
                  <dt className="text-ink/60">makes</dt>
                  <dd className="font-bold">{legacy.yield}</dd>
                </div>
              )}
              {legacy.time && (
                <div>
                  <dt className="text-ink/60">takes</dt>
                  <dd className="font-bold">{legacy.time}</dd>
                </div>
              )}
            </dl>
            {legacy.ingredients.length > 0 && (
              <>
                <p className="kicker mt-6 text-ink/70">you need</p>
                <ul className="mt-3 space-y-2">
                  {legacy.ingredients.map((ing) => (
                    <li key={ing.item} className="border-b border-ink/15 pb-2">
                      {ing.item}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        )}
        <div className={`min-w-0 ${narrow ? "max-w-none" : "max-w-3xl"}`}>
          {/* ```tab fences come through as placeholders, everything else is plain prose */}
          {splitTabBlocks(post.html).map((seg, i) =>
            "tab" in seg ? (
              <TabBlockView key={i} block={seg.tab} />
            ) : (
              <div key={i} className="prose-site" dangerouslySetInnerHTML={{ __html: seg.html }} />
            )
          )}
        </div>
      </div>

      <footer className="mt-16 flex flex-wrap gap-3 border-t border-ink/15 pt-8">
        {tag && (
          <Link to={`/?t=${tag}`} className="btn">
            more {tag}
          </Link>
        )}
        <Link to="/blog" className="btn-ghost">
          all writing
        </Link>
      </footer>
    </article>
  );
}
