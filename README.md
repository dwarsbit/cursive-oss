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
  <a href="https://scholarkit.app/docs/cursive/">Documentation</a> ·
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
your computer. Cursive is open source and one of
[the Scholarkit apps](#the-scholarkit-apps). A free
Scholarkit account adds online services: sync between your computers, editing
in the browser and publishing a project as a site.

Download Cursive from [Releases](https://github.com/dwarsbit/cursive-oss/releases),
or use it in the browser at cursive.scholarkit.app. To run it from the
source, see [Develop](#develop).

## Features

Every feature is described in [the documentation](https://scholarkit.app/docs/cursive/),
with guides for writing with citations, turning a paper into a talk,
keeping a reading list and teaching a course.

- **[Write](https://scholarkit.app/docs/cursive/reference/blocks/)**: blocks from headings and to-do lists to callouts, tables, code and equations, with properties at the top of a page, templates, images and files, and `[[` links between pages.
- **[Cite](https://scholarkit.app/docs/cursive/reference/citations/)**: type `@` to cite a work from your binders, Zotero, a BibTeX file or by its DOI, and get a reference list in APA, Chicago, Harvard, IEEE, MLA or Vancouver style. Add footnotes, number figures, tables and equations, and map arguments.
- **[Draw and prove](https://scholarkit.app/docs/cursive/reference/automata-and-logic/)**: diagrams, automata, grammars, truth tables and natural deduction proofs, made and changed in the page.
- **[Organize](https://scholarkit.app/docs/cursive/reference/databases/)**: databases as a table, board, list, gallery or calendar, a map of how your pages link, search across the project and a history of each page.
- **[Present](https://scholarkit.app/docs/cursive/reference/slides/)**: slides with layouts and speaker notes, conference posters that check they read from a distance, and a first draft of either from your paper.
- **[Teach](https://scholarkit.app/docs/cursive/reference/quizzes-and-assignments/)**: quizzes, assignments with a rubric, exercises, fill in the blanks and flashcards. On a published site, learners hand in their work and you grade it (Pro).
- **[Assistant](https://scholarkit.app/docs/cursive/reference/assistant/)**: ask about your pages, rewrite a passage or find a source to cite, with Scholarkit AI, your own provider or a model on your computer.
- **[Share and publish](https://scholarkit.app/docs/cursive/reference/export/)**: export to PDF, PowerPoint, Word, HTML or a course for Canvas and Moodle, work on a project together, and publish it as a site, at your own domain if you like.
- **[Your files](https://scholarkit.app/docs/cursive/reference/your-files/)**: every page is a Markdown file in a folder on your computer, which other Markdown tools read. A free Scholarkit account syncs it and opens it in the browser.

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

## The Scholarkit apps

Cursive is one of eleven open-source apps for students and academics. One free
Scholarkit account keeps your projects together.

| App                                         | What it's for                                                   | Source code                                              |
| ------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------- |
| [Binder](https://scholarkit.app/binder)     | Collect, read and understand your sources                       | [binder-oss](https://github.com/dwarsbit/binder-oss)     |
| [Polemic](https://scholarkit.app/polemic)   | Write, compile and revise your paper in LaTeX                   | [polemic-oss](https://github.com/dwarsbit/polemic-oss)   |
| [Cursive](https://scholarkit.app/cursive)   | Turn your notes into talks, tutorials and sites                 | [cursive-oss](https://github.com/dwarsbit/cursive-oss)   |
| [Waypoint](https://scholarkit.app/waypoint) | Plan your courses, keep up and know what to review              | [waypoint-oss](https://github.com/dwarsbit/waypoint-oss) |
| [Primer](https://scholarkit.app/primer)     | Practice for your exams and keep what you learn on cards        | [primer-oss](https://github.com/dwarsbit/primer-oss)     |
| [Rapport](https://scholarkit.app/rapport)   | Turn an interview recording into a checked transcript           | [rapport-oss](https://github.com/dwarsbit/rapport-oss)   |
| [Automata](https://scholarkit.app/automata) | Build and test automata, parse with grammars and draw L-systems | [automata-oss](https://github.com/dwarsbit/automata-oss) |
| [Figure](https://scholarkit.app/figure)     | Draw diagrams for your paper, slides and notes                  | [figure-oss](https://github.com/dwarsbit/figure-oss)     |
| [Logic](https://scholarkit.app/logic)       | Make truth tables and write proofs that are checked as you go   | [logic-oss](https://github.com/dwarsbit/logic-oss)       |
| [Formula](https://scholarkit.app/formula)   | Solve equations, plot functions and check your own steps        | [formula-oss](https://github.com/dwarsbit/formula-oss)   |
| [Chart](https://scholarkit.app/chart)       | Make charts from your data, with the numbers behind them        | [chart-oss](https://github.com/dwarsbit/chart-oss)       |

## Develop

Cursive is a Tauri app: a React front end in `src/` and a Rust back end in
`src-tauri/`. The block editor is a package of its own in `packages/editor`. The same front end runs in a browser.

This repository mirrors Cursive's folder in the Scholarkit monorepo, where
it is developed, and is updated with every change there. Pull requests are
welcome here: an accepted one is applied in Scholarkit and comes back with
the next update. [CONTRIBUTING.md](CONTRIBUTING.md) says how.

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
sign in on that server first. The desktop app signs in to `https://api.scholarkit.app`; start it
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
- `src-tauri/tauri.conf.json`: the desktop app's content security policy. `tauri.android.conf.json` and `tauri.ios.conf.json` beside it give the phone app its own, shorter list of addresses it may connect to.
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

Cursive recognizes drawn symbols with the model of [Hand-TeX](https://github.com/VoxelCubes/Hand-TeX)
(GPL-3.0). It learned from the drawings of [Detexify](https://github.com/kirel/detexify-data), which are
available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
