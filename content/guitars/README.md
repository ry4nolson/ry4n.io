# Guitars

Every markdown file in this folder is a guitar on the wall at `/guitars`, with its own page at `/guitars/<filename>`.

```md
---
title: "the deco build"
order: 6                 # lower hangs first
shelves: [built]         # the filters. they're named in content/pages/guitars.md
backdrop: dark           # orange, light, pale, dark, black or cream. the color behind it on its own page
blurb: "One line, for the list and link previews."
parts:                   # optional. buttons that fly to a spot on the 3d model
  - at: bridge           # body, back, neck, joint (where the neck meets the body, from behind), headstock, strings, controls, bridge, pickup-neck, pickup-middle, pickup-bridge,
                         # or a name from `spots` in the model
    label: "the Floyd Rose"
    note: "optional line under it"
    guitar: schecter     # optional, links to another guitar
photos:                  # real ones, in public/guitars/collection/
  - src: /guitars/collection/deco.webp
    alt: "What's in the picture"
related:                 # optional link at the bottom
  guitar: schecter
  label: "where the Invader went"
post: deco-build         # optional. links to a post, but only once the post isn't a draft
draft: true              # optional, only shows in `npm run dev` and Netlify previews
---

The story.
```

- The 3D model is code, not a file. It's in `src/guitars/specs.ts`, under the same name as the markdown file, and the name goes in `src/guitars/names.ts` too. A guitar with no model fails the build and says which one.
- The song it plays for "play a show" is in `src/guitars/song.ts`, under the same name. No song, no button. How to write one is at the top of that file.
- The text over and around the wall is in `content/pages/guitars.md`.
- To see how fast it's running, put `?fps` on the end of the address. Tap the meter to close it.
