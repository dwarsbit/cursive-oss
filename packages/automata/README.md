# @scholarkit/automata

The engine of [Automata](../../apps/automata): automata, grammars, parsers and L-systems, their conversions and how they are drawn. It has no interface and no text of its own. What it finds comes back as data, such as the steps of a conversion, and the app puts it into words.

| File                              | What it does                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `model.ts`                        | The documents: finite automata, pushdown automata, Turing machines, grammars, L-systems and conversions |
| `fa.ts`                           | Runs finite automata, makes them deterministic and as small as possible, compares two                   |
| `expression.ts`                   | Reads and writes regular expressions, and converts them to and from automata                            |
| `pda.ts`, `tm.ts`                 | Run pushdown automata and Turing machines, and tell when one loops                                      |
| `grammar.ts`                      | Reads and writes grammars, and finds their first and follow sets                                        |
| `rewrite.ts`                      | Rewrites grammars: Chomsky normal form, left recursion, left factoring                                  |
| `parse.ts`, `tree.ts`             | Parse words with LL(1), SLR(1), CYK and brute force, step by step, and place the parse trees            |
| `bridges.ts`                      | Goes from grammars to automata and back                                                                 |
| `languages.ts`                    | Compares the words of two automata or grammars                                                          |
| `lsystem.ts`                      | Grows L-systems and draws them                                                                          |
| `layout.ts`, `geometry.ts`        | Place the states, arrows and labels                                                                     |
| `picture.ts`, `pdf.ts`, `tikz.ts` | Write a drawing as SVG, PDF and TikZ code                                                               |
| `jflap.ts`                        | Reads and writes JFLAP's `.jff` files                                                                   |
| `link.ts`, `read.ts`              | Put a document in a link, and check one that comes from outside                                         |

`.jff` support follows the format of the files. None of it is JFLAP's code, whose license doesn't go with ours.

Everything exports from `src/index.ts`, and Vite apps use it from there without a build. Node services import `@scholarkit/automata/node`, which `pnpm build` makes in `dist/`.
