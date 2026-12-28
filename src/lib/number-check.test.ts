// @vitest-environment happy-dom
import { testsIn } from "@scholarkit/chart-editor/number-check";
import { documentExtensions } from "@scholarkit/editor/editor/extensions";
import {
  setTextMarks,
  showText,
  TextMarks,
  type FindPlaces,
} from "@scholarkit/editor/editor/text-marks";
import { Editor } from "@tiptap/core";
import { afterEach, expect, it } from "vitest";

let editor: Editor;
afterEach(() => editor.destroy());

const find: FindPlaces = (text) => testsIn(text, "markdown");
const PAGE = `Quizzing helped, *t*(56) = 2.67, *p* = .010.

- In study 2 as well, $t(38) = 1.31$, $p = .026$.
- And again, *t*(38) = 1.31, *p* = .026, so it holds.`;

it("marks a result in its paragraph, in text and in equations, and follows typing", () => {
  editor = new Editor({
    extensions: [...documentExtensions(), TextMarks],
    content: PAGE,
    contentType: "markdown",
  });
  const said = "t(38) = 1.31, p = .026";
  // The page and its Markdown give the results the same names.
  expect(
    testsIn(editor.getMarkdown(), "markdown").map((one) => [one.said, one.nth]),
  ).toEqual([
    ["t(56) = 2.67, p = .010", 0],
    [said, 0],
    [said, 1],
  ]);
  const marked = () =>
    [...editor.view.dom.querySelectorAll(".citation-flag")]
      .map((el) => el.textContent)
      .join("");

  setTextMarks(editor, find, [{ said, nth: 1, tone: "bad", selected: false }]);
  expect(marked()).toBe("t(38) = 1.31, p = .026");
  editor.commands.insertContentAt(1, "Note. ");
  expect(marked()).toBe("t(38) = 1.31, p = .026");

  setTextMarks(editor, find, [{ said, nth: 0, tone: "bad", selected: false }]);
  expect(marked()).toContain(", ");
  expect(showText(editor, find, said, 0)).toBe(true);
  expect(editor.state.selection.$from.parent.textContent).toContain("In study 2");
  expect(showText(editor, find, said, 2)).toBe(false);

  setTextMarks(editor, find, []);
  expect(marked()).toBe("");
});
