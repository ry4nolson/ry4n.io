# Projects

Every markdown file in this folder is a page at `/projects/<filename>`. It also shows up as a tile on the home page and in the list at `/projects`.

```md
---
title: Clumsy
tagline: One line, for tiles, link previews and the top of the page.
order: 1                 # lower comes first. no order goes last
platforms: [macOS, Windows, Linux]
tags: [Tauri, Rust]
links:                   # the first one is the orange button
  - label: GitHub
    href: https://github.com/ry4nolson/clumsy
screenshots:             # optional, put images in public/screenshots/
  - src: /screenshots/clumsy/reading-light.webp
    alt: What's in the picture
credits: Optional small print under the screenshots.
status: deprecated       # optional, retires it. leave it out for live projects
statusNote: Why it's retired.
draft: true              # optional, only shows in `npm run dev` and Netlify previews
---

What it is. This goes in the orange box.

## what it does

- this list goes in the black box
- one line each

## anything else

Optional. Any other `##` section goes under the boxes as regular writing, as long as you want.
```

- The black box looks for a heading called `what it does` (or `what it did`, for retired ones). Leave it out and there's no black box.
- If a line in the top part has a colon followed by a space, put quotes around the value.
- For a changelog, add `content/changelogs/<same filename>.md`.
- Files starting with `_` and this README are ignored.
