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
draft: true              # only shows in `npm run dev` and Netlify previews
---

Regular markdown here.
```

- The first tag decides the tile color and which filter it lives under. Tags are defined in `src/lib/tags.ts`.
- `type: recipe` turns the page into a cook-along card: quantity and size pickers that scale the amounts, grams/cups and oven toggles, checkable ingredients (with optional ones you can skip), steps with "move on when" cues, built-in timers with alarms, and a dough split calculator. Progress saves in the browser. Copy `_recipe-template.md`, it documents every field. Old recipes with plain string ingredients and no `steps` still get the simple card.
- ` ```tab ` fences turn into interactive tab players (rendered tab, play button, speed, loop, click). Yaml inside. `5:7>` is string 5, fret 7, accented. Strings count guitar style, 6 is the low one. Non-accented notes are palm muted unless `pm: false`. `|` is just for reading, bar lines come from the meter. Tunings: E standard, Drop D, D standard, Drop C, C standard.

  ```tab
  title: optional label above it
  mixer: true              # chug/accent sliders, "accents only", "hum the melody"
  riffs:
    - name: Laid to Rest
      by: Lamb of God
      tuning: Drop D
      meter: 12/8
      meters: [3/4]        # optional, lets the reader recount it
      bpm: 115             # in the meter's beat (dotted quarter for 12/8)
      tab: "5:5> 6:5 6:0 6:5 5:5> 6:5"
      note: optional line under the tab
      parts:               # optional, replaces tab/note. the reader flips between them
        - label: first half
          tab: "..."
          note: optional
  caption: optional line under the block
  ```

  the sound comes from `public/audio/guitar/fluid/` (left) and `public/audio/guitar/musyng/` (right), one mp3 per midi note, `34.mp3` through `66.mp3` (Bb1 to F#4). drop your own recordings in with the same names to replace them, one take per side. record them already amped. missing notes get repitched from the nearest one, and if nothing loads it falls back to a built-in synth.

  `kind: builder` makes a four-note riff builder instead, see the metal riff post for the fields.

  `kind: experiment` plays one riff four ways (original, melody only, every note on one pitch, everything palm muted) and lets the reader switch while it plays. it takes the same fields as a single riff, plus `one`, the note the last two modes use.

  ```tab
  kind: experiment
  name: Laid to Rest
  tuning: Drop D
  meter: 12/8
  bpm: 105
  tab: "5:6> 6:5 6:0 6:5 5:6> 6:5 | ..."
  one: "6:8"
  takes:                   # optional, real recordings. leave it out until the files exist
    bpm: 105               # the tempo they were recorded at, in the meter's beat
    offset: 0              # seconds before the first note, if the file has a lead-in
    original: /audio/takes/hidden-rhythm/original.mp3
    melody: /audio/takes/hidden-rhythm/melody.mp3
    one: /audio/takes/hidden-rhythm/one.mp3
    muted: /audio/takes/hidden-rhythm/muted.mp3
  ```

  each take is one pass of the tab, recorded to a click, already amped, put under `public/audio/takes/`. the player cuts it into eighth notes and plays them off the same clock as everything else, so speed, loop, click and the playhead keep working. a mode with no file (or a file that won't load) uses the sampled guitar.
- `draft: true` hides the post everywhere except `npm run dev` and Netlify deploy previews, where anyone with the link can read it. Delete the line to publish.
- Files starting with `_` and this README are ignored.
