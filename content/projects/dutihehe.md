---
title: dutiHEHE
tagline: Pick which Mac app opens what, in bulk. Then catch it when something changes it back.
order: 5
platforms: [macOS 13+]
tags: [macOS, Swift, duti, Launch Services]
links:
  - label: Website
    href: https://dutihehe.netlify.app/
  - label: GitHub
    href: https://github.com/ry4nolson/dutiHEHE
screenshots:
  - src: /screenshots/dutihehe/extensions.webp
    alt: Extensions tab, file types grouped by category
  - src: /screenshots/dutihehe/apps.webp
    alt: Apps tab, every app and how many types it owns
  - src: /screenshots/dutihehe/schemes.webp
    alt: URL Schemes tab, what opens http, mailto, and the rest
---

macOS makes you fix file defaults one Get Info window at a time. Then Xcode updates and takes .json back anyway. dutiHEHE shows what your Mac really opens everything with, lets you change a whole pile at once, and tells you when something else messes with it. It's a UI on top of duti, a command line tool that does the same job with less clicking and more typing.

## what it does

- Every extension grouped by type. Change one, a few, or the whole category
- Flip it around: pick an app, see what it owns, and hand it everything it can open
- Handlers for links too, like http, mailto, tel, and zoommtg
- A banner when a default changes behind your back. Review it, restore it, or let it go
- Finds file types still pointed at apps you deleted
- Undo, snapshots before bulk changes, and settings you can export to another Mac
