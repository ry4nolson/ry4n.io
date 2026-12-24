---
title: knURLink
tagline: A menu bar app that sends every link to the right browser or profile.
order: 2
platforms: [macOS 14+]
tags: [macOS, Swift, Menu bar, MIT]
links:
  - label: Website
    href: https://knurlink.ry4n.io/
  - label: GitHub
    href: https://github.com/ry4nolson/knurlink
screenshots:
  - src: /screenshots/knurlink/picker.webp
    alt: The browser picker that pops up at your cursor
  - src: /screenshots/knurlink/rules.webp
    alt: Domain, path, and app rules
  - src: /screenshots/knurlink/private.webp
    alt: Hold shift for a private window
  - src: /screenshots/knurlink/extras.webp
    alt: Rule tester, launch at login, update check
---

knURLink sets itself as your default browser and then decides where each link actually goes. Rules match on domain, path, or the app the link came from. No match? A little picker pops up at your cursor.

## what it does

- One bubble per browser, plus one per profile for Chromium browsers and Safari
- Domain, path, and source app rules that combine
- Opens Safari profile windows and private or incognito windows
- Sends Linear links straight to the Linear app
- A rule tester that shows which rule wins, and hold Option to skip the rules
- Links and rules stay on your Mac. The only network call is an optional update check
