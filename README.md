<p align="center">
  <img src="assets/app-icon.svg" alt="Cursive app icon" height="80">
</p>

<h1 align="center">Cursive</h1>

<p align="center">
  <strong>Write, present, teach</strong><br>
  An academic editor for taking notes, building presentations and creating tutorials.
</p>

<p align="center">
  <a href="https://github.com/dwarsbit/cursive-oss/actions/workflows/ci.yml"><img src="https://github.com/dwarsbit/cursive-oss/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/dwarsbit/cursive-oss?color=9A4A1C" alt="License"></a>
  <a href="https://github.com/dwarsbit/cursive-oss/releases"><img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux%20%7C%20browser-9A4A1C" alt="Platforms: macOS, Windows, Linux and the browser"></a>
</p>

<p align="center">
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/dwarsbit/cursive-oss/releases">Releases</a> ·
  <a href="https://github.com/dwarsbit/polemic-oss">Polemic</a>
</p>

<p align="center">
  <img src="assets/readme/editor.png" alt="The editor with the pages of a project on the left and a page with properties, a callout and a to-do list on the right" width="800">
</p>

Cursive is an academic editor for taking notes, building presentations and
creating tutorials, for macOS, Windows, Linux and the browser. It is made
for students, researchers and teachers: notes for a course or a thesis,
slides for a talk, and tutorials with quizzes and assignments for a class.
You write in blocks, and every page stays a Markdown file in a folder on
your computer. Cursive is open source and the companion of
[Polemic](https://github.com/dwarsbit/polemic-oss), the LaTeX editor. A free
Polemic account adds online services: sync between your computers, editing
in the browser and publishing a project as a site.

Cursive is in early development. Version 0.1.0 is not released yet, so for
now you run it from the source, as described under [Develop](#develop).

## Features

### Write

- **Blocks**: text, headings, to-do, bulleted and numbered lists, toggle,
  quote, callout, table, code with syntax colors, equation and divider.
  Type `/` to pick one, or hover a block to add one under it or drag it to
  another place.
- **Selection toolbar**: select text to make it bold, italic, underlined,
  struck through, inline code, highlighted or a link, or to turn its block
  into another one.
- **Visual and Markdown mode**: switch with Cmd/Ctrl + /. Markdown mode
  shows the page as its file, with the title in the front matter.
- **Markdown underneath**: every block is read from and written to
  Markdown, so a page opens in any other Markdown tool. Callouts are quotes
  that open with `[!note]`, toggles are `<details>` elements and equations
  are TeX between `$$`.
- **Templates**: start a project from a template for lecture notes, a lab
  report, a literature review, a research paper, a thesis outline, reading
  notes, a conference talk, lecture slides, a thesis defense or a course
  module.
- **Notes and properties**: a project is notes and presentations in folders,
  listed as a tree in the sidebar in the order you drag them into. The front
  matter of a note shows under its title: text, lists such as tags, dates,
  numbers, checkboxes and links.
- **Databases**: a database collects pages as entries, such as the papers
  of a literature review, the chapters of a thesis or the sessions of a
  course, and shows them as a table, a board, a list, a gallery or a
  calendar. Each view has its own filters, sort and grouping, and you can
  add a view of a database to any page as a block. Start from a template
  (reading list, course schedule, glossary, thesis chapters, research log or
  data table), or add works from a binder as entries. On a published site a
  database's page shows all its views; a property can stay off the site.
- **Fill column**: the assistant reads each entry's page and proposes a
  value for a property, such as the method or sample of each paper. You
  accept or reject each suggestion, and nothing changes until you do.
- **Summary row**: under a table, count the filled cells or the checked
  boxes, or show the sum, average, median, smallest or largest of a number.
- **Databases in Markdown**: a database is a page whose front matter
  holds its properties and views under `database:`, and its entries are
  the pages in the folder of the same name. Each entry's values are its
  own front matter, so the files read anywhere else too.
- **References**: type `@` to cite a work from the binders in your
  Scholarkit account, the Zotero app on your computer, your library or group
  libraries at zotero.org, a BibTeX file, or by its DOI, ISBN, arXiv ID or
  PubMed ID, which your Scholarkit account looks up. The page keeps its own
  copy of each work, so it reads without Binder or Zotero, and shows a
  reference list in APA, Chicago, Harvard, IEEE, MLA or Vancouver style. When
  a work changes in its binder or in Zotero, the page says so and you update
  it or keep your copy. **Open in Binder** on a citation opens the work in its
  binder. Citations are written `[@key]` and the
  works sit in a `bibliography` block, as Pandoc and other Markdown tools
  read them.
- **Numbered figures, tables and equations**: give an image, a table or an
  equation a number and a caption, and refer to it with `@` as "Figure 2".
  The ids are written as Quarto writes them, `{#fig-scores}`, and the
  numbers count themselves.
- **Footnotes**: add one from the `/` menu, the selection toolbar or with
  Cmd/Ctrl + Alt + F, and write the note in the field under its number. A note
  takes bold, italic, links and citations. The notes are numbered for you and
  listed under the page, or at the bottom of a slide. A footnote is written
  `^[The note.]` where it is cited, as Pandoc and Obsidian read it. Numbered
  notes (`[^1]`) from other tools are read too.
- **Argument maps**: add an **Argument map** from the `/` menu to map an
  argument: a conclusion, the reasons for it, objections and replies, as
  boxes with arrows, or as numbered premises in **Standard form**. A claim
  can cite one of the page's works. The assistant drafts a map when you ask
  and checks one with **Check**, but never changes it. A map is written as
  an `argdown` code block, which Binder reads too, and published sites and
  exports show it.
- **Images and files**: add an image or a file from the `/` menu, or drop
  or paste it on a page. It is copied into the project's `attachments`
  folder and written as a Markdown image or link.
- **Links between pages**: type `[[` to link to another page. A link is
  written `[[Page title]]`, as Obsidian reads it, and follows the page when
  it gets another title or moves. Under each page you see the pages that
  link to it, and **Map** shows the page among its links and the works it
  cites.
- **Map of the project**: the map button in the sidebar draws every page
  and every work you cite as a dot, and links and citations as lines, as a
  graph view does. Color the dots by folder or by a database field such as
  Status, and point out what needs work, such as reading notes no other
  page uses yet.
- **Search and find**: search every page of a project with Cmd/Ctrl +
  Shift + F, and find and replace in a page with Cmd/Ctrl + F.
- **History**: Cursive keeps snapshots of each page while you write. Compare
  one with the page now and restore it from the history button in the
  header.

### Present

- **Slides**: a presentation is a page that is a set of slides. The sidebar
  lists them under it, as it lists the pages in a folder, where you add,
  delete and drag them.
- **Layouts and speaker notes**: each slide is a 16:9 page of blocks with a
  layout: title, title and content, big number or quote. A slide that holds
  more than fits says so, and you split it in two or make its text smaller.
- **Present**: show the slides full screen and move between them with the
  arrow keys. On a published site a presentation is a slide player.
- **One Markdown file**: slides sit between dividers (`---`), with a
  slide's layout in a `slide` code block and its notes in a `notes` code
  block. Other Markdown tools show the whole talk as one document.

- **Posters**: a poster is a page you lay out on one big sheet: A0 to A3
  or 36 × 48 inches, upright or on its side, in two to four columns. A
  heading 2 starts a section, and a divider (`---`) starts the next column.
  The title, authors, institution and conference sit in its header.
- **Fit and size**: a column that runs past the bottom of the sheet says
  so, and you make the text smaller, move its last block on or add a
  column. The panel shows the smallest text in points and from how far
  away it reads.
- **Export a poster**: a PDF for printing at its size, or on a smaller
  sheet for a test print, a small PDF to share, one large PowerPoint slide
  or a PNG picture. Before you print, the export names the images that
  will look blurry: those below 150 dpi on paper.
- **QR code**: a poster can carry a QR code in its header that opens the
  poster on your site, where it reads as a web page on a phone. Print
  it after you publish, and keep the poster's file name.
- **Draft talk or poster**: the assistant drafts a talk or a poster from a
  paper, as a new page next to it, using only the paper's text, figures,
  tables and citations. Each slide and section says where in the paper
  it comes from, and the draft names any number the paper doesn't have.
  Undo the draft, or keep it.
- **One Markdown file**: the poster's size, color and header are in its
  front matter, so other Markdown tools show it as one document.

### Teach

- **Quizzes and assignments**: add a quiz with options, points, attempts
  and an explanation, or an assignment with instructions, a due date and a
  rubric.
- **Tutorial blocks**: learning goals, key terms, a video, before and
  after, fill in the blanks, put in order, an exercise with a hint and a
  model answer, and flashcards.
- **Progress for readers**: on a published tutorial, readers check their
  answers, see their points and mark pages as complete. The correct answers
  stay on the server until a quiz is answered.
- **Learners and grading** (Pro plan): readers sign in with a Scholarkit
  account to keep their progress and hand in assignments as text or a file.
  You see their work under **Publish → Learners**, give points per
  criterion and write feedback.

### Publish

- **Desktop app**: a project is a folder in the Cursive folder in your home
  folder, or any other folder you open. Each page
  is a `.md` file in it, saved as you type, and a page or folder you delete
  moves to the trash.
- **Sync** (Polemic account): sync the folder to your account. Changes
  travel both ways, also the ones you made offline, and two changes to the
  same page are both kept.
- **In the browser** (Polemic account): open and edit the projects in your
  account at cursive.scholarkit.app.
- **Working together**: in a project you share with others, you see their
  faces, carets and changes as they type, in the browser and in the
  desktop app. The desktop app still saves every page in the folder.
- **Sites** (Polemic account): the **Publish** button makes a site of the
  project's pages, at an address you choose. Publish again to bring the
  site up to date, or unpublish it.
- **Themes**: give a site one of six themes: Cursive, Journal, Plum,
  Blueprint, Midnight or Gallery. A theme sets the colors, typefaces and
  shapes of every page, slide and quiz.
- **Site map**: turn on **Add a map** when you publish, and the site gets a
  Map page that shows how its pages link and which works they cite. Hover
  a dot to light up its lines, and click it to open the page.
- **Export**: the **Export** button, or Cmd/Ctrl + P, exports a page, a
  presentation or the whole project as PDF, PowerPoint, Word, HTML or a
  course for a learning platform.
  - **PDF**: **Save…** (in the browser, **Download**) saves the PDF with
    no print window, on A4 or Letter. A presentation is one slide per
    page, or the slides with their speaker notes under them. In the
    browser the server makes the PDF, so you need to be signed in.
    **Print…** opens the print window, to print on paper.
  - **PowerPoint**: each slide becomes a slide with text you can edit, in
    the same layout, with its speaker notes. Equations are pictures.
  - **Word**: headings, lists, tables, images, footnotes and the reference
    list in Word's own styles, to edit as a handout.
  - **HTML**: one file that opens in any browser, with the images inside it.
  - **Course**: a Common Cartridge 1.1 file that Canvas, Moodle and
    Brightspace import. Each page becomes a page, and its quizzes, blanks
    with one gap and exercises become a quiz after it that the platform
    grades. Folders become sections or modules. Put in order, blanks with
    several gaps and assignments stay on their page, as they print.

Sync carries the pages and the images and files they show. An empty folder
stays on the computer it was made on.

## Compared with Polemic, Notion and Obsidian

|                              | Cursive                            | Polemic             | Notion                      | Obsidian              |
| ---------------------------- | ---------------------------------- | ------------------- | --------------------------- | --------------------- |
| Made for                     | Notes, presentations and tutorials | Papers in LaTeX     | Team workspaces             | Personal notes        |
| Runs on                      | Desktop and browser                | Desktop             | Browser, desktop and mobile | Desktop and mobile    |
| Files on your own machine    | Yes, Markdown                      | Yes, LaTeX          | No                          | Yes, Markdown         |
| Open source                  | Yes                                | Yes                 | No                          | No                    |
| Block editor with a `/` menu | Yes                                | No                  | Yes                         | No                    |
| Source of every page         | Yes, Markdown                      | Yes, LaTeX          | No                          | Yes, Markdown         |
| PDF as the result            | No                                 | Yes                 | No                          | No                    |
| Publish as a site            | Yes, with an account               | No                  | Yes                         | Yes, as a paid add-on |
| Slides                       | Yes                                | With LaTeX packages | No                          | Yes                   |
| Quizzes and assignments      | Yes                                | No                  | No                          | No                    |
| Citations                    | Binder, Zotero, BibTeX, six styles | Yes, with BibTeX    | No                          | With plugins          |
| Links and backlinks          | Yes                                | Within a paper      | Yes                         | Yes                   |
| Databases                    | Yes, as Markdown pages             | No                  | Yes                         | Yes, with Bases       |
| Graph view                   | Yes, with cited works              | No                  | No                          | Yes                   |
| Mobile app                   | No                                 | No                  | Yes                         | Yes                   |

- **Compared with Polemic**: Polemic is for the paper itself: LaTeX, a
  bibliography and a PDF that reviewers comment on. Cursive is for what
  surrounds the paper: your notes, the talk and the course. Both keep
  plain files on your machine and use the same account.
- **Compared with Notion**: Notion keeps your pages in its own workspace
  online, with databases and teams. Cursive keeps each page as a Markdown
  file in a folder you choose, its databases too, and adds slides, quizzes
  and assignments.
- **Compared with Obsidian**: both work on a folder of Markdown files and
  link notes with `[[links]]`, and both draw them as a graph. Cursive's map
  also shows the works you cite and points out notes no page uses yet.
  Obsidian has plugins. Cursive has a block editor, slides with layouts,
  and quizzes and assignments with grading.
- **Switching to Cursive**: open any folder of Markdown files as a project.
  Cursive reads the front matter of each file as the page's properties.

## Develop

Cursive is a Tauri app: a React front end in `src/` and a Rust back end in
`src-tauri/`. The block editor is a package of its own in `packages/editor`. The same front end runs in a browser.

This repository mirrors Cursive's folder in the Scholarkit monorepo, where
it is developed, and is updated with every change there. Pull requests are
welcome here: an accepted one is applied in Scholarkit and comes back with
the next update.

### Requirements

- Node.js 26 or later and pnpm
- Rust (stable) with cargo and the
  [Tauri prerequisites](https://tauri.app/start/prerequisites/), for the
  desktop app

### Run

```bash
pnpm install
pnpm tauri dev    # the desktop app
pnpm dev          # a demo in the browser, at http://localhost:1430
pnpm dev:web      # the browser app as the server serves it, at the root of cursive.<domain>
```

`pnpm dev` keeps a sample project in the browser's own storage.
`pnpm dev:web` needs a Scholarkit server on this computer (`pnpm dev` in
the Scholarkit monorepo's `apps/api`), or the one `CURSIVE_SERVER` names;
sign in on that server first. The desktop app signs in to `https://app.polemicapp.com`; start it
with `CURSIVE_SERVER=http://localhost:3000` for a server on this computer.

### Check

CI runs the same checks on every pull request.

```bash
pnpm lint
pnpm typecheck
pnpm test
cd src-tauri && cargo test
```

### Build

```bash
pnpm tauri build  # the desktop app
pnpm build:web    # the browser app, into dist-web
```

### More

- `packages/editor`: the block editor, shared with
  [Binder](https://github.com/dwarsbit/binder-oss) as the package
  `@scholarkit/editor` ([README](packages/editor/README.md))
  - `src/editor`: the blocks and their Markdown form, and numbered
    figures, tables and equations (`numbering.ts`)
  - `src/components`: the two editors, their menus and the page's
    properties
  - `src/references`: citations, the `bibliography` block, the citation
    styles (`apa.ts`, `styles.ts`), Zotero (`zotero.ts`), BibTeX files
    (`bibtex.ts`) and DOI, ISBN, arXiv and PubMed lookup through the server (`lookup.ts`)
  - `src/lib`: a page as a Markdown file (`page-file.ts`), its properties,
    links between pages and search
- `src/components`: the sidebar and the dialogs
- `src/lib`: a project as a folder of pages (`project.ts`) and its stores
  for the desktop app, the demo and the server, and sync (`link-sync.ts`)
- `src-tauri`: the desktop app, which reads and writes the project's
  folder and signs in to the account
- `docker/web`: the image of the browser build, which Scholarkit's
  **Cursive web image** workflow pushes to
  `ghcr.io/dwarsbit/scholarkit-cursive-web`
- `src-tauri/tauri.conf.json`: the desktop app's content security policy.
  Scripts come only from the app itself. Images may come from any `https:`
  address, because a page can show an image by its web address, as Markdown
  does; fetching them through the app instead is a change we may make later.
  Styles allow `'unsafe-inline'`, because the editor and its menus set styles
  on elements, which a nonce can't cover.
- [Releasing](docs/releasing.md): how a version is built and published
- [Content style](CONTENT.md): the rules for all public text, from the
  Polemic design system. Change them there first.
- [Interface languages](packages/i18n/README.md): every message goes
  through `t()`; `pnpm i18n` updates the catalogs in `src/locales`

## License

[GPL-3.0](LICENSE)
