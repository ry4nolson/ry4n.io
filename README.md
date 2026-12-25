# ry4n.io

Personal portfolio for **Ryan Olson**. Built with React 19, React Router v7 (SSR), Tailwind CSS, Vite, and Netlify.

## Stack

- **React 19** + **React Router v7** with SSR
- **Tailwind CSS** for styling
- **Vite** with `@react-router/dev/vite`
- **Netlify** hosting via `@netlify/vite-plugin-react-router`
- **Markdown** for everything you read on the site: posts in `content/posts/`, projects in `content/projects/`, page copy in `content/pages/`, project changelogs in `content/changelogs/` (bundled at build time with `import.meta.glob`, parsed with gray-matter + marked)
- **TypeScript** throughout

## Structure

- **Home** (`/`): a type-wall sentence where each orange word is a filter (`/?t=guitars`, `/?t=kitchen`, ...), over a mosaic of posts and projects
- **Tags**: guitars, kitchen, pond, workshop, records, code. Defined in `src/lib/tags.ts`
- **Posts** (`/blog`, `/blog/:slug`, `/rss.xml`): markdown in `content/posts/`, with optional recipe cards
- **Code** (`/projects/:slug`, optional `/projects/:slug/changelog`): markdown in `content/projects/`
- **Guitars** (`/guitars`, `/guitars/:slug`): every guitar in 3d. words in `content/guitars/`, models in `src/guitars/`
- **About** (`/about`), the home sentence, page intros, footer and 404: markdown in `content/pages/`

## Writing a post

Add `content/posts/<slug>.md`. Frontmatter and options are in `content/posts/README.md`. Drafts appear in `npm run dev` and Netlify Deploy Previews. Anyone with the preview URL can read them.

## Adding a project

Add `content/projects/<slug>.md`. The fields are in `content/projects/README.md`. Set `status: deprecated` with a `statusNote` to retire it. For a changelog, add `content/changelogs/<slug>.md`.

## Adding a guitar

Add `content/guitars/<slug>.md` (fields in `content/guitars/README.md`) and a model with the same name in `src/guitars/specs.ts` and `src/guitars/names.ts`. Models are code: a body outline in `outlines.ts`, a paint job in `finishes.ts`, and a list of parts. `build.ts` turns that into geometry and `scene.ts` runs the wall.

## Editing the other pages

Everything else is in `content/pages/`, listed in `content/pages/README.md`. A typo in the top part of any file fails the build and names the file, so the live site stays as it was.

## Run locally

```bash
npm install
npm run dev
```

Dev server runs at [http://localhost:5173](http://localhost:5173).

## Build

```bash
npm run build
```

Output: `build/client` (static assets) and `build/server` (SSR entry). Preview the production build:

```bash
npm run preview
```

## Deploy to Netlify

1. Connect the repo to Netlify (GitHub/GitLab/Bitbucket).
2. Build settings (usually auto-detected from `netlify.toml`):
   - **Build command:** `npm run build`
   - **Publish directory:** `build/client`
   - **Functions directory:** `netlify/functions` (optional; for serverless later)
3. Deploy.

Netlify's React Router plugin handles SSR and redirects.

## Project changelogs

- Add a `.md` file in `content/changelogs/` named by project slug (e.g. `cutover.md`, `the-annex.md`).
- Optional frontmatter: `title` (page heading; defaults to the filename).
- The Projects page shows a **Changelog** link for each project that has a matching file. No file = no link.
- Content is Markdown, parsed at build time.

## Optional: Now / Uses page

To add a "Now" or "Uses" page, add a route in `src/routes.ts` and a corresponding file in `src/routes/` (e.g. `route("now", "routes/now.tsx")`).
