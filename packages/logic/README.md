# @scholarkit/logic

The engine of [Logic](../../apps/logic): formulas, truth tables, proofs, counterexamples and hints. It has no interface and no text of its own. What it finds comes back as data, such as why a line doesn't follow, and the app puts it into words.

| File                                | What it does                                                                                 |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| `model.ts`                          | The documents: truth tables and proofs                                                       |
| `formula.ts`                        | Reads and writes formulas, and says where one goes wrong                                     |
| `truth.ts`, `exercise.ts`           | Works out truth tables, what they show and new ones to fill in                               |
| `models.ts`                         | Looks for a counterexample: a small world where the premises are true and the conclusion not |
| `rules.ts`, `check.ts`              | The rules, and the check of each line of a proof                                             |
| `edit.ts`                           | Adds and removes lines, and keeps the numbers they cite right                                |
| `hint.ts`                           | Finds the next useful step of a proof, and only that                                         |
| `tree.ts`                           | Turns a proof into a tree                                                                    |
| `glyphs.ts`, `picture.ts`, `pdf.ts` | Draw tables, proofs, trees and worlds as SVG and PDF                                         |
| `latex.ts`                          | Writes them as LaTeX, with the `fitch` and `bussproofs` packages                             |
| `link.ts`, `read.ts`                | Put a document in a link, and check one that comes from outside                              |

The rules and their names are those of _forall x: Calgary_. The tests check them against truth tables and small worlds rather than against themselves, and follow the hints to the end of hundreds of random arguments.

Everything exports from `src/index.ts`, and Vite apps use it from there without a build. Node services import `@scholarkit/logic/node`, which `pnpm build` makes in `dist/`.
