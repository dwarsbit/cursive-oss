# @scholarkit/automata-editor

The screens of Automata: drawing automata and testing words, tables, conversions, grammars with their parsers, and L-systems. The Automata app and Cursive's dialog show the same ones. The engine under them is `@scholarkit/automata`.

- `DocView`: the screen for a document, in one of its views (`viewsOf` lists them)
- `StoreContext`: where the document is kept. The screens read and change it only through this store, which `createShelf` of `@scholarkit/small-app` makes
- `StartKinds`, `StartExamples`, `StartExpression`, `StartFile`: what a page to start something new is made of
- `exportsOf`: the pictures, LaTeX and files a document can become
- `styles.css`: the look, inside an element with the classes `sk-app sk-automata`. The color comes from outside, from `--tint` and `--primary`

The texts are messages without a catalog here: each app that uses the package has them in its own, see [`@scholarkit/i18n`](../i18n/README.md).
