import { absoluteUrl } from "./site";

/** keys match the files og/generate.ts writes to public/og/<key>.png */
export const ogKey = {
  home: "home",
  about: "about",
  blog: "blog",
  projects: "code",
  tag: (slug: string) => `tag-${slug}`,
  post: (slug: string) => `post-${slug}`,
  project: (slug: string) => `project-${slug}`,
};

export function ogImageUrl(key: string): string {
  return absoluteUrl(`/og/${key}.png`);
}

/** the meta tags for a page in content/pages */
export function pageSeo(page: { title: string; cardTitle?: string; description: string }, image: string, imageUrl?: string) {
  return seo({ title: page.title, cardTitle: page.cardTitle, description: page.description, image, imageUrl });
}

interface SeoInput {
  /** the <title>, already suffixed */
  title: string;
  /** the shorter title for cards; defaults to title */
  cardTitle?: string;
  description: string;
  image: string; // og key
  /** a real photo instead of the generated card */
  imageUrl?: string;
  type?: "website" | "article";
}

export function seo({ title, cardTitle, description, image, imageUrl, type = "website" }: SeoInput) {
  const img = imageUrl ? (imageUrl.startsWith("http") ? imageUrl : absoluteUrl(imageUrl)) : ogImageUrl(image);
  const t = cardTitle ?? title;
  return [
    { title },
    { name: "description", content: description },
    { property: "og:type", content: type },
    { property: "og:title", content: t },
    { property: "og:description", content: description },
    { property: "og:image", content: img },
    ...(imageUrl
      ? []
      : [
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
        ]),
    { property: "og:image:alt", content: t },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: t },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: img },
  ];
}
