---
title: Guitloft
tagline: A parametric electric guitar designer that runs in your browser.
order: 3
platforms: [Web]
tags: [React, TypeScript, SVG, Zustand]
links:
  - label: GitHub
    href: https://github.com/ry4nolson/guitar-generator
screenshots:
  - src: /screenshots/guitloft/top.webp
    alt: A T-style body with its edit points
  - src: /screenshots/guitloft/menu.webp
    alt: Picking a body template
  - src: /screenshots/guitloft/lp.webp
    alt: An LP-style body with a tune-o-matic bridge
  - src: /screenshots/guitloft/offset.webp
    alt: An offset V with a pointy headstock
---

A CAD-ish editor for electric guitar designs. Pick a body, bend the curves, fan the frets, move the neck joint and the bridge follows. Then export clean SVG. It's a foundation for a build-ready tool, not a finished fabrication product.

## what it does

- Parametric body templates with manual Bézier edits that stick
- Multiscale frets with separate bass and treble scale lengths
- Scale-locked bridge that holds nut-to-bridge distance when the neck moves
- Hardtail, TOM, double-lock, and sync trem bridges
- Headless, paddle, 6-inline, 3x3, and pointy headstocks with tuner layouts
- Reference image tracing, JSON save and load, SVG export in three styles
