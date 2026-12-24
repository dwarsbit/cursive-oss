# @scholarkit/logic-editor

The screens of Logic: truth tables, proofs in lines and as a tree, counterexamples, practice and the settings for signs and rules. The Logic app and Cursive's dialog show the same ones. The engine under them is `@scholarkit/logic`.

- `DocView`: the screen for a document, in one of its views (`viewsOf` lists them), with the settings dialog
- `StoreContext`: where the document is kept. The screens read and change it only through this store, which `createShelf` of `@scholarkit/small-app` makes
- `StartKinds`, `StartExamples`, `StartFile`: what a page to start something new is made of
- `useExports`: the pictures, LaTeX and files a document can become
- `styles.css`: the look, inside an element with the classes `sk-app sk-logic`. The color comes from outside, from `--tint` and `--primary`

The texts are messages without a catalog here: each app that uses the package has them in its own, see [`@scholarkit/i18n`](../i18n/README.md).
