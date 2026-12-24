# Pages

The words on the pages that aren't posts or projects. Edit the file, the page changes.

| file | where it shows up |
| --- | --- |
| `home.md` | the big sentence on the home page |
| `about.md` | `/about` |
| `code.md` | top of `/projects` |
| `writing.md` | top of `/blog`, plus the rss feed description |
| `guitars.md` | top of `/guitars`, its filters, and its tile on the home page |
| `footer.md` | the bottom of every page |
| `not-found.md` | the 404 page |

- `heading` is the big type at the top. `**bold**` in it comes out orange.
- `title` is the browser tab. `description` is for google and link previews.
- `cardTitle` and `cardDescription` are what link previews and their images say. Optional, they fall back to `title` and `description`.
- Everything under the `---` is the body, regular markdown.
- In `home.md`, a link to `/?t=<tag>` is one of the orange filter words. `aside` is the small text after the sentence and `hint` is the line under it.
- In `guitars.md`, `shelves` are the filters. the short name on the left is what goes in a guitar's `shelves`.
- In `about.md`, `facts` is the black box. `label: value`, one per line.
- If a line in the top part has a colon followed by a space, put quotes around the value.
- These seven files are wired to pages by name. Don't rename them.
