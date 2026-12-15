---
title: Easy burger buns
date: 2026-12-09
type: recipe
tags: [kitchen]
version: "4.6"
time: about 1 hr 45 min
description: Same round pans as the Schlotzsky's bread, or the 9 cavity tray for sliders. Pick how many and how big, weigh the flour, one rise.
noun: bun
quantity: { min: 1, max: 8, default: 3 }
sizes:
  - label: 4"
    detail: about 87 g
    each: 87
  - label: 5"
    detail: about 130 g
    each: 130
  - label: Slider tray
    detail: 9 cavity, about 48 g
    each: 48
    untested: true
    quantity: { min: 1, max: 9, default: 9 }
    say:
      pans: Tray
      prep: Set the silicone tray on a sheet pan, it's floppy and the holes need something under them. Spray the cavities lightly.
      shape: Tuck the edges under into a tight oval, set it seam down in a cavity, and press it out into the corners.
      riseset: The tray on its sheet pan, middle rack of the oven (off, light on).
      wash: Brush with water for pale, soft slider tops, or the leftover egg if you want them shiny.
      bakeall: the tray on its sheet pan
      release: No knife on silicone. Flex the tray and push each bun up from underneath, then onto a rack.
      releaselabel: out of the tray at
# words that change with the size. the slider tray swaps in its own.
say:
  pans: Pans
  prep: Grease the pans with soft butter, bottoms and all the way up the walls. Not oil spray, it slides off steel walls and the buns stick.
  shape: Tuck the edges under into a tight ball, set it seam down in the pan, and press flat until it almost reaches the edges.
  riseset: All pans on one rack in the oven (off, light on), same distance from the bulb.
  wash: Brush with the leftover egg (or water), seeds if you want.
  bakeall: all pans together
  release: Run a butter knife around the edges while the pans are hot, then tip them onto a rack.
  releaselabel: knife out at
dough: 390
gear:
  - label: The round pans
    url: https://link.amazon/B08hsHlE8
ingredients:
  - item: Bread flour
    g: 180
    density: 2.5
  - item: Water
    ml: 128
    ifSkipped: { Potato flakes: 83 }
  - item: Beaten egg
    tsp: 6.75
    note: Beat one whole egg, about 3 tbsp (two for a big batch). This much goes in the dough, the rest is your egg wash.
  - item: Butter
    g: 21
    density: 4.7
  - item: Sugar
    g: 19
    density: 4
  - item: Instant yeast
    g: 3.6
    density: 3.2
  - item: Salt
    g: 3.4
    density: 6
    note: Table salt or fine sea salt.
  - item: Potato flakes
    optional: true
    g: 11
    density: 1.2
    note: Plain instant flakes. Softer bun, stays fresh longer. The water includes what they soak up, so skipping them cuts the water too.
ovens:
  - label: Oven
    temp: 375F
    rack: middle rack
    time: [15-19 min, 17-21 min, 12-15 min]
  - label: Toaster oven
    temp: 350F convection
    rack: lowest rack
    time: [18-22 min, 20-24 min, 14-17 min]
steps:
  - title: "{pans} and egg"
    do: "{prep} Beat one egg."
  - title: Dry
    do: In a mixing bowl, stir together the flour, potato flakes, sugar, yeast and salt. The yeast goes in with the flour, not the water. The flour protects it from the heat.
  - title: Warm the wet
    do: Microwave the water and butter in 10 second bursts until the butter melts. Stir in your batch's egg.
    done: It reads about 120F, anywhere from 110 to 130. Over 130, let it cool.
  - title: Mix and rest
    do: Pour it into the flour and stir until there's no dry flour left. Still dry and shaggy? Add water 1 tsp at a time now, until it's soft and a little sticky. Then cover and rest 10 minutes.
    done: No dry flour left, soft and a little sticky.
    timer:
      label: rest
      minutes: 10
  - title: Knead
    do: Knead 5-10 minutes. Mixer only for big batches, about 390 g of dough and up (hook, speed 2, 7-8 min). Add-ins like diced jalapeno go in the last minute.
    done: A small piece stretches thin without tearing right away. Passes early? It's done. Still batter-like after 3 minutes? Flour 1 tsp at a time. Stiff? Water 1 tsp at a time.
    timer:
      label: knead
      minutes: 5
      hint: 5-10 min, go by the stretch test
  - title: Split and shape
    do: Weigh the total and divide by {pieces}, about {each} each. {shape}
  - title: One rise
    do: No cover. {riseset} Ignore the rim. Pull them out and preheat to {temp} with 15 minutes left. Tops drying out? Flip a big bowl over them, nothing touching the dough.
    done: Doubled in size. Poke it with a floured finger, the dent springs back slowly. Go by size, not the clock.
    timer:
      label: rise, first look
      minutes: 45
      hint: usually 45-75 min
  - title: Bake
    do: "{wash} Bake {bakeall}, {oven} at {temp}, {rack}, {bake}."
    done: The center reads 190F (88C). Go by the thermometer, not the color. Pale or damp bottom? Back in a few minutes.
    timer: bake
  - title: Release and cool
    do: "{release} Brush the tops with butter for a soft crust."
    done: 20 minutes on the rack.
    timer:
      label: "{releaselabel}"
      minutes: 5
---

**Weigh the flour.** Scooped cups pack in about 20 percent extra and turn the dough into clay. Cup amounts are spoon-and-level if you have to. Skip the 6" pans for this, too much bread for a burger.

**Slider tray.** The 9 cavity silicone tray, 3 1/4 x 2 1/2 inch cavities. 48 g a cavity makes a low, soft bun, which is what a White Castle style slider wants. A full tray is about 432 g of dough, so the mixer handles it.

**Timing.** About 1 hr 45 min. RapidRise is built for one rest and one rise. Don't bake until they've doubled.

**Yeast.** A packet is 2 1/4 tsp. Clip the rest shut and fridge it, use within a week or two. Not sure it's alive? 1/4 tsp in 2 tbsp lukewarm water with a pinch of sugar. No bubbles in 10 minutes, it's dead.

**Potato flakes.** Plain instant flakes. They soak up 4-5x their weight in water, which is why the water looks high. They make the bun softer and keep it fresh longer.

**Weights.** Expect the total to come in 5-10 g under. Dough sticks to the bowl and hook. The scale is for splitting evenly. Judge the dough by feel.

**Freezing.** Freeze baked buns sliced.
