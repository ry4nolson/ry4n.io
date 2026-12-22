# Posts

Every markdown file in this folder is a post at `/blog/<filename>`. It also shows up as a tile on the home page and under its tag.

```md
---
title: The title
date: 2026-12-09
tags: [guitars]          # guitars, kitchen, pond, printing, workshop, records, code
type: post               # post, recipe, or log
description: One line for tiles and link previews. Falls back to the first paragraph.
image: /guitars/deco.jpg # optional, put images in public/
featured: true           # optional, bigger type in the writing list
draft: true              # visible in dev and Netlify Deploy Previews
---

Regular markdown here.
```

- The first tag decides the tile color and which filter it lives under. Tags are defined in `src/lib/tags.ts`.
- `type: recipe` turns the page into a cook-along card: quantity and size pickers that scale the amounts, grams/cups and oven toggles, checkable ingredients (with optional ones you can skip), steps with "move on when" cues, built-in timers with alarms, and a dough split calculator. Progress saves in the browser. Copy `_recipe-template.md`, it documents every field. Old recipes with plain string ingredients and no `steps` still get the simple card.
- `draft: true` shows the post in `npm run dev` and Netlify Deploy Previews. Anyone with the preview URL can read drafts. Production, regular branch deploys, RSS and the sitemap exclude drafts. Delete the line to publish.
- Files starting with `_` and this README are ignored.
