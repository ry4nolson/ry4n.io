export type ProjectStatus = "active" | "deprecated";

export interface ProjectLink {
  label: string;
  href: string;
}

export interface Screenshot {
  src: string;
  alt: string;
}

export interface Project {
  slug: string;
  title: string;
  /** one-liner for cards */
  tagline: string;
  /** a couple of sentences for the detail page */
  description: string;
  features: string[];
  platforms: string[];
  tags: string[];
  status: ProjectStatus;
  /** shown on deprecated projects */
  statusNote?: string;
  /** a tiny label for the card corner, like "free" or "MIT" */
  sticker?: string;
  links: ProjectLink[];
  screenshots?: Screenshot[];
  /** small print under the screenshots, for other people's work that needs a credit */
  credits?: string;
}

export const projects: Project[] = [
  {
    slug: "clumsy",
    title: "Clumsy",
    tagline: "No tricks, no acrobatics. A small, fast PDF and Markdown viewer.",
    description:
      "A PDF and Markdown viewer that opens fast and stays out of the way. Tabs, splits, word-by-word compare, page editing, markup, and digital signatures. Free and open source, on Mac, Windows, and Linux.",
    features: [
      "Tabs and split panes, thumbnails, outlines, regex search, dark pages",
      "Highlights, drawings, comments, sticky notes, and form filling, saved back into the PDF",
      "Reorder, rotate, delete, extract, merge, OCR, and password pages, all undoable",
      "Compare PDFs word by word and Markdown line by line, then export a report",
      "Markdown with tables, task lists, code highlighting, and a live source editor",
      "Verify and sign PDFs with certificates you already have. Your key never leaves the machine",
    ],
    platforms: ["macOS", "Windows", "Linux"],
    tags: ["Tauri", "Rust", "PDF", "Open source"],
    status: "active",
    sticker: "free",
    links: [
      { label: "getclumsy.app", href: "https://getclumsy.app" },
      { label: "GitHub", href: "https://github.com/ry4nolson/clumsy" },
    ],
    screenshots: [
      { src: "/screenshots/clumsy/reading-light.webp", alt: "Reading a long PDF with page thumbnails" },
      { src: "/screenshots/clumsy/compare-light.webp", alt: "Comparing two PDF versions word by word" },
      { src: "/screenshots/clumsy/markdown-light.webp", alt: "Markdown with tables, task lists, and code" },
      { src: "/screenshots/clumsy/sign-light.webp", alt: "Signing a PDF" },
    ],
  },
  {
    slug: "knurlink",
    title: "knURLink",
    tagline: "A menu bar app that sends every link to the right browser or profile.",
    description:
      "knURLink sets itself as your default browser and then decides where each link actually goes. Rules match on domain, path, or the app the link came from. No match? A little picker pops up at your cursor.",
    features: [
      "One bubble per browser, plus one per profile for Chromium browsers and Safari",
      "Domain, path, and source app rules that combine",
      "Opens Safari profile windows and private or incognito windows",
      "Sends Linear links straight to the Linear app",
      "A rule tester that shows which rule wins, and hold Option to skip the rules",
      "Links and rules stay on your Mac. The only network call is an optional update check",
    ],
    platforms: ["macOS 14+"],
    tags: ["macOS", "Swift", "Menu bar", "MIT"],
    status: "active",
    sticker: "MIT",
    links: [
      { label: "Website", href: "https://knurlink.ry4n.io/" },
      { label: "GitHub", href: "https://github.com/ry4nolson/knurlink" },
    ],
    screenshots: [
      { src: "/screenshots/knurlink/picker.webp", alt: "The browser picker that pops up at your cursor" },
      { src: "/screenshots/knurlink/rules.webp", alt: "Domain, path, and app rules" },
      { src: "/screenshots/knurlink/private.webp", alt: "Hold shift for a private window" },
      { src: "/screenshots/knurlink/extras.webp", alt: "Rule tester, launch at login, update check" },
    ],
  },
  {
    slug: "guitloft",
    title: "Guitloft",
    tagline: "A parametric electric guitar designer that runs in your browser.",
    description:
      "A CAD-ish editor for electric guitar designs. Pick a body, bend the curves, fan the frets, move the neck joint and the bridge follows. Then export clean SVG. It's a foundation for a build-ready tool, not a finished fabrication product.",
    features: [
      "Parametric body templates with manual Bézier edits that stick",
      "Multiscale frets with separate bass and treble scale lengths",
      "Scale-locked bridge that holds nut-to-bridge distance when the neck moves",
      "Hardtail, TOM, double-lock, and sync trem bridges",
      "Headless, paddle, 6-inline, 3x3, and pointy headstocks with tuner layouts",
      "Reference image tracing, JSON save and load, SVG export in three styles",
    ],
    platforms: ["Web"],
    tags: ["React", "TypeScript", "SVG", "Zustand"],
    status: "active",
    sticker: "wip",
    links: [{ label: "GitHub", href: "https://github.com/ry4nolson/guitar-generator" }],
    screenshots: [
      { src: "/screenshots/guitloft/top.webp", alt: "A T-style body with its edit points" },
      { src: "/screenshots/guitloft/menu.webp", alt: "Picking a body template" },
      { src: "/screenshots/guitloft/lp.webp", alt: "An LP-style body with a tune-o-matic bridge" },
      { src: "/screenshots/guitloft/offset.webp", alt: "An offset V with a pointy headstock" },
    ],
  },
  {
    slug: "the-annex",
    title: "The Annex",
    tagline: "Sync your Mac folders to your NAS from the menu bar.",
    description:
      "A macOS menu bar app that syncs your folders to your NAS, with an optional symlink mode so files live on the NAS but still feel local. Open source (GPL-3.0), pay what you want.",
    features: [
      "Sync pairs with per-folder controls",
      "Symlink mode so the NAS holds the files and your Mac holds the shortcuts",
      "Searchable activity log and transfer stats",
      "Scheduling and rsync options for people who like knobs",
      "In-app changelog and update controls",
    ],
    platforms: ["macOS"],
    tags: ["macOS", "Swift", "NAS", "Open source"],
    status: "active",
    sticker: "GPL",
    links: [
      { label: "theannex.app", href: "https://theannex.app" },
      { label: "GitHub", href: "https://github.com/ry4nolson/TheAnnex" },
    ],
    screenshots: [
      { src: "/screenshots/theannex/GeneralTab.png", alt: "General tab, devices and status" },
      { src: "/screenshots/theannex/SyncFoldersTab.png", alt: "Sync Folders tab, sync pairs and controls" },
      { src: "/screenshots/theannex/ActivityLogTab.png", alt: "Activity Log tab, searchable sync log" },
      { src: "/screenshots/theannex/StatisticsTab.png", alt: "Statistics tab, charts and transfer metrics" },
      { src: "/screenshots/theannex/AdvancedTab.png", alt: "Advanced tab, scheduling and rsync options" },
      { src: "/screenshots/theannex/WhatsNewTab.png", alt: "What's New tab, changelog inside the app" },
      { src: "/screenshots/theannex/AboutTab.png", alt: "About tab, version and update controls" },
    ],
  },
  {
    slug: "dutihehe",
    title: "dutiHEHE",
    tagline: "Pick which Mac app opens what, in bulk. Then catch it when something changes it back.",
    description:
      "macOS makes you fix file defaults one Get Info window at a time. Then Xcode updates and takes .json back anyway. dutiHEHE shows what your Mac really opens everything with, lets you change a whole pile at once, and tells you when something else messes with it. It's a UI on top of duti, a command line tool that does the same job with less clicking and more typing.",
    features: [
      "Every extension grouped by type. Change one, a few, or the whole category",
      "Flip it around: pick an app, see what it owns, and hand it everything it can open",
      "Handlers for links too, like http, mailto, tel, and zoommtg",
      "A banner when a default changes behind your back. Review it, restore it, or let it go",
      "Finds file types still pointed at apps you deleted",
      "Undo, snapshots before bulk changes, and settings you can export to another Mac",
    ],
    platforms: ["macOS 13+"],
    tags: ["macOS", "Swift", "duti", "Launch Services"],
    status: "active",
    sticker: "free",
    links: [
      { label: "Website", href: "https://dutihehe.netlify.app/" },
      { label: "GitHub", href: "https://github.com/ry4nolson/dutiHEHE" },
    ],
    screenshots: [
      { src: "/screenshots/dutihehe/extensions.webp", alt: "Extensions tab, file types grouped by category" },
      { src: "/screenshots/dutihehe/apps.webp", alt: "Apps tab, every app and how many types it owns" },
      { src: "/screenshots/dutihehe/schemes.webp", alt: "URL Schemes tab, what opens http, mailto, and the rest" },
    ],
  },
  {
    slug: "boomont",
    title: "boomont",
    tagline: "A small, wrong version of Beaumont, Texas that you can drive around in.",
    description:
      "A driving game that runs in your browser. It's the real town, squeezed: the good parts of Beaumont cut out at full size and slid together, with real streets, real aerial photos on the ground, and most of the roof heights from laser scans. Then I renamed most of it. The grocery store is called HELL. It's a parody, and it isn't connected to the city or any business in it.",
    features: [
      "Four views: straight down, tilted, behind the car, or in the driver's seat",
      "Phone, keyboard, or controller. Nothing to install",
      "Day, night, storms, and roads as bad as the real ones",
      "Cops and six missions pulled from local news. Off until you turn them on",
      "You can get out and ride the dog. Or the cat",
      "Every car but the rat rod is built in code when the game loads. The three radio stations are synthesized too",
    ],
    platforms: ["Web"],
    tags: ["JavaScript", "three.js", "Python", "OpenStreetMap"],
    status: "active",
    sticker: "free",
    links: [
      { label: "Play it", href: "https://boomont.beard.workers.dev" },
      { label: "Website", href: "https://boomont.netlify.app" },
      { label: "GitHub", href: "https://github.com/ry4nolson/boomont" },
    ],
    screenshots: [
      { src: "/screenshots/boomont/hell.webp", alt: "HELL, the grocery store, and a school bus" },
      { src: "/screenshots/boomont/maloo.webp", alt: "Riding Maloo past Olson's Garage" },
      { src: "/screenshots/boomont/far-left.webp", alt: "The Far Left, a bar on the west edge of town" },
      { src: "/screenshots/boomont/rain.webp", alt: "Downtown at night in the rain, from straight above" },
    ],
    credits:
      "Map data © OpenStreetMap contributors, Overture Maps, Microsoft (ODbL). Aerial photos USDA NAIP and TxGIO. Laser scans USGS and TxGIO. Rat rod body based on a Honda S2000 model by Waqas Alam, CC BY 4.0, changed.",
  },
  {
    slug: "cutover",
    title: "Cutover",
    tagline: "Website migration diff. Old domain vs new domain, one scan.",
    description:
      "Compared an old site and a new one in a single scan and flagged missing pages, broken redirects, and performance regressions before go-live. Core Web Vitals and CSV export included.",
    features: [
      "Missing page detection across old and new domains",
      "Redirect chain validation",
      "TTFB, LCP, and Core Web Vitals comparison",
      "CSV export",
    ],
    platforms: ["Web"],
    tags: ["React", "Migration", "QA"],
    status: "deprecated",
    statusNote:
      "Cutover is retired. It's not getting updates and the hosted version may go away. Leaving it here for the record.",
    links: [],
  },
];

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}

export const activeProjects = projects.filter((p) => p.status === "active");
export const deprecatedProjects = projects.filter((p) => p.status === "deprecated");

