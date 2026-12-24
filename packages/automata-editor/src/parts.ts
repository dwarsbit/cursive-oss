/**
 * Automata's screens in pieces, for an app that puts one inside its own: a question in Primer that
 * is answered with a drawing. The classes are those of styles.css, in an element with `sk-app` and
 * `sk-automata`. No piece here needs the store, or Tailwind.
 */
export { Editor } from "./components/Editor";
export { Expression, Name, Word } from "./components/Maths";
export { Viewer } from "./components/Viewer";
export { addState, changeState, removeStates } from "./lib/edit";
export { expressionProblem } from "./lib/expressions";
export { asExpression, asWord, type Piece } from "./lib/math";
export { grammarProblem, listed } from "./lib/words";
