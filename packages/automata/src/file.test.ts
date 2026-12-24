import { describe, expect, it } from "vitest";
import {
  emptyAutomaton,
  emptyGrammar,
  expressionTex,
  fromFile,
  linesPicture,
  partOf,
  pictureOf,
  readDoc,
  readGrammar,
  rulesPicture,
  toCodeFile,
  toPictureFile,
  type Doc,
} from "./index.js";

const plain = (doc: Doc | null) => doc && { ...doc, id: "" };

describe("saved files", () => {
  const doc = { ...emptyAutomaton("fa", "Ends in 01 & more"), id: "" };

  it("open again from a picture", () => {
    const file = toPictureFile(pictureOf(doc), doc);
    expect(file).toMatch(/^<svg data-automata="[\w-]+" xmlns=/);
    expect(plain(fromFile(file))).toEqual(plain(readDoc(doc)));
  });

  it("say which of the document's pictures they are", () => {
    const file = toPictureFile(pictureOf(doc), doc, "rules");
    expect(partOf(file)).toBe("rules");
    expect(plain(fromFile(file))).toEqual(plain(readDoc(doc)));
    expect(partOf(toPictureFile(pictureOf(doc), doc))).toBeNull();
  });

  it("open again from code, with the name on its first line", () => {
    const file = toCodeFile(
      "\\begin{tikzpicture}",
      doc,
      (p) => `https://a.test/#doc=${p}`,
    );
    expect(file.split("\n")[0]).toBe("% Made in Automata: Ends in 01 & more");
    expect(file.split("\n")[2]).toBe("\\begin{tikzpicture}");
    expect(plain(fromFile(file))).toEqual(plain(readDoc(doc)));
  });

  it("are told from other files", () => {
    expect(fromFile("<svg xmlns='x'></svg>")).toBeNull();
    expect(fromFile("% #doc=abc\n")).toBeNull();
    expect(fromFile('<svg data-automata="abc">')).toBeNull();
  });
});

describe("rules and expressions", () => {
  it("shows the rules of one variable on one line", () => {
    const { text, split } = { ...emptyGrammar(""), text: "S → aSb\nS → ε\nAB → a" };
    const { marks } = rulesPicture(readGrammar(text, split));
    expect(
      marks.map((mark) => mark.is === "text" && mark.text.replaceAll("\u00a0", " ")),
    ).toEqual(["S  → aSb | ε", "AB → a      "]);
  });

  it("keeps every line as long as the longest", () => {
    const texts = linesPicture(["a", "abc"]).marks.map(
      (m) => m.is === "text" && m.text,
    );
    expect(texts).toEqual(["a\u00a0\u00a0", "abc"]);
  });

  it("writes an expression as math", () => {
    expect(expressionTex("(0|1)*01")).toBe("$(0 \\mid 1)^{*}01$");
    expect(expressionTex("a\\*b+")).toBe("$a{*}b^{+}$");
  });
});
