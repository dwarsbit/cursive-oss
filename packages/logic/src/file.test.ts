import { describe, expect, it } from "vitest";
import { emptyTable, fromFile, partOf, toCodeFile, toPictureFile } from "./index.js";

describe("saved files", () => {
  const doc = { ...emptyTable("Late train & more"), id: "" };
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9"></svg>';

  it("open again, and say which of the document's pictures they are", () => {
    const file = toPictureFile(svg, doc, "table");
    expect(file).toMatch(/^<svg data-logic="[\w-]+" data-part="table" xmlns=/);
    expect(partOf(file)).toBe("table");
    expect({ ...fromFile(file)!, id: "" }).toEqual(doc);
  });

  it("open again from code, with the name on its first line", () => {
    const file = toCodeFile("\\begin{tabular}", doc, (p) => `https://l.test/#doc=${p}`);
    const lines = file.split("\n");
    expect(lines[0]).toBe("% Made in Logic: Late train & more");
    expect(lines[2]).toBe("\\begin{tabular}");
    expect({ ...fromFile(file)!, id: "" }).toEqual(doc);
    expect(fromFile("% #doc=abc\n")).toBeNull();
  });

  it("are told from other files", () => {
    expect(fromFile(svg)).toBeNull();
    expect(partOf(svg)).toBeNull();
    expect(fromFile('<svg data-logic="abc">')).toBeNull();
  });
});
