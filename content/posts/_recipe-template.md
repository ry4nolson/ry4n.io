---
title: Recipe name
date: 2026-12-09
type: recipe
tags: [kitchen]
version: "1"
time: about 2 hr
description: One line for the top of the page and link previews.
draft: true

# the cook picks how many and which size. amounts below scale to match.
noun: bun                 # "rolls" is figured out, set nouns: if the plural is weird
quantity: { min: 1, max: 6, default: 3 }
sizes:
  - label: 4"
    detail: slider        # small print on the button
    each: 95              # grams of dough per piece
  - label: 6"
    each: 213
    untested: true        # shows "untested"
  - label: Slider tray
    each: 48
    quantity: { min: 1, max: 9, default: 9 }  # optional, its own how-many. picking it starts full
    say:                  # optional, swaps in its own words for the {tokens} below
      prep: Spray the silicone tray lightly.
defaultSize: 0            # which size starts picked, counting from 0

# words for your own {tokens} in steps (titles and timer labels too). a size's say wins.
say:
  prep: Grease the pans with soft butter.

# the ingredient amounts below make this many grams of dough
dough: 426

# links in the sidebar. sizes limits a link to some sizes, counting from 0.
gear:
  - label: The round pans
    url: https://example.com/pans
    sizes: [0]

# g: weighed. density is grams per tsp, used to work out cups. packet: 7 shows "1 packet" near 7 g.
# ml: liquids. tsp: volume only (beaten egg). perPiece: tsp per pan, one per size (pan butter).
ingredients:
  - item: Bread flour
    group: dry, in the bowl   # optional heading
    g: 225
    density: 2.5
  - item: Instant yeast
    g: 5
    density: 3.2
    packet: 7
  - item: Milk
    ml: 120
  - item: Potato flakes
    optional: true            # gets a skip button
    g: 7
    density: 1.2
    note: Small print under the ingredient.
  - item: Soft butter
    group: for the pans
    perPiece: [0.67, 1.5]

# oven toggle. time is per size. the bake timer uses the low end.
ovens:
  - label: Oven
    temp: 375F
    rack: middle rack
    time: [18-22 min, 20-25 min]
  - label: Toaster oven
    temp: 350F convection
    rack: lowest rack
    time: [15-20 min, about 20 min]

# do = the instruction, done = "move on when". only do is required.
# tokens fill in from what's picked: {pieces} {noun} {size} {each} {total} {oven} {temp} {rack} {bake}, plus any say: words
# a line that starts with { needs quotes around it.
steps:
  - title: Mix
    do: Stir it all together.
    done: No dry flour left.
    facts:                    # little numbers next to the step
      - label: batter
        value: about {total}
      - label: by hand
        perGram: 0.235        # scales with the dough
        unit: strokes
        round: 5
  - title: Rest
    do: Cover it.
    timer: 10                 # plain minutes
  - title: Rise
    do: Oven off, light on.
    timer:
      label: rise, first look
      minutes: 35             # when the alarm goes off
      hint: usually 40-60 min
  - title: Bake
    do: Split into {pieces}, about {each} each. Bake at {temp}, {bake}.
    timer: bake               # uses the picked oven and size
---

Copy this file, drop the underscore from the name, fill it in. Files that start with `_` are ignored.

Everything down here shows up under "notes" at the bottom of the page. Markdown tables work for troubleshooting.
