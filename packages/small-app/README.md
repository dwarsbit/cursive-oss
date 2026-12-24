# @scholarkit/small-app

What the small browser apps share, and the dialogs with their screens in Cursive. These apps have no server of their own: a document stays in the browser, and a link holds a copy of the whole document.

- `createShelf` keeps an app's documents in local storage, with undo, redo and links. Without a storage key it keeps them only while the window is open, as a dialog needs
- `download`, `pickFile`, `toPng` and `fileName` for files
- `historyKey`, `isSaveKey`, `MOD` and `SHIFT_MOD` for keyboard shortcuts
- `toast` and `Toaster` for a short note at the bottom of the window
- `IconButton`
- `PreviewCard`: a card with a picture beside the button you point at, such as an example. Its look is in `preview-card.css`, which `frame.css` includes
- `frame.css`: buttons, fields, the header, the page to start something new and the export dialog, on the editor package's tokens. It works inside an element with the class `sk-app`

It holds no text, so it has no catalogs: an app passes its own labels.
