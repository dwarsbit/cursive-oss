import { describe, expect, it } from "vitest";
import { readPage, writePage } from "@scholarkit/editor/lib/page-file";
import { isPresentation } from "@/slides/deck";
import {
  DEFAULT_POSTER,
  NEW_POSTER,
  isPoster,
  posterLayout,
  posterSheet,
  readableFrom,
  readColumns,
  readPosterSettings,
  readProperty,
  setProperty,
  smallestPoints,
  withColumnCount,
  writeColumns,
  writePosterSettings,
} from "./poster";

const FILE = `---
title: Nurses trust triage software more when it shows its reasons
type: poster
size: a1
orientation: landscape
color: plum
text: small
qr: true
authors: Marit Visser, Aylin Kaya
affiliation: "Utrecht University: Nursing Science"
event: ENC 2027, Lisbon
---

## Background

Emergency departments use triage software.

> Do nurses follow the advice more when it says why?

---

## Results

| Advice | Agreement |
| --- | --- |
| Alone | 61% |
| With reasons | 78% |

\`\`\`python
# a divider in code stays in its column
---
\`\`\`

---

## What this means

1. Show the reasons next to the advice.
`;

describe("posters", () => {
  it("are pages that say type: poster", () => {
    const page = readPage(FILE);
    expect(isPoster(page)).toBe(true);
    expect(isPresentation(page)).toBe(false);
    expect(isPoster(readPage(NEW_POSTER))).toBe(true);
    expect(isPoster(readPage("# Notes"))).toBe(false);
  });

  it("read their settings from the front matter", () => {
    expect(readPosterSettings(readPage(FILE).properties)).toEqual({
      size: "a1",
      landscape: true,
      color: "plum",
      small: true,
      qr: true,
      authors: "Marit Visser, Aylin Kaya",
      affiliation: "Utrecht University: Nursing Science",
      event: "ENC 2027, Lisbon",
    });
    expect(readPosterSettings("type: poster")).toEqual(DEFAULT_POSTER);
    // A value this app doesn't know is read as the one a poster starts with.
    expect(readPosterSettings("type: poster\nsize: b0\ncolor: neon").size).toBe("a0");
  });

  it("write their settings back, leaving the rest of the front matter as it was", () => {
    const page = readPage(FILE);
    expect(
      writePosterSettings(page.properties, readPosterSettings(page.properties)),
    ).toBe(page.properties);
    const next = writePosterSettings("type: poster\nlang: nl", {
      ...DEFAULT_POSTER,
      color: "petrol",
      authors: "  A. Kaya ",
    });
    expect(next).toBe("type: poster\nlang: nl\ncolor: petrol\nauthors: A. Kaya");
    expect(writePosterSettings(next, DEFAULT_POSTER)).toBe("type: poster\nlang: nl");
  });

  it("quote a value only when YAML needs it", () => {
    expect(setProperty("", "event", "ENC 2027, Lisbon")).toBe(
      "event: ENC 2027, Lisbon",
    );
    expect(setProperty("", "event", "Lisbon: ENC")).toBe('event: "Lisbon: ENC"');
    expect(setProperty("", "event", "2027")).toBe('event: "2027"');
    expect(readProperty('event: "Lisbon: ENC"', "event")).toBe("Lisbon: ENC");
    expect(readProperty("event: 'It''s here'", "event")).toBe("It's here");
    expect(setProperty("a: 1\nevent: x", "event", null)).toBe("a: 1");
  });

  it("keep their columns between dividers, and code blocks whole", () => {
    const columns = readColumns(readPage(FILE).markdown);
    expect(columns).toHaveLength(3);
    expect(columns[1]).toContain("---\n```");
    expect(columns[2]).toBe(
      "## What this means\n\n1. Show the reasons next to the advice.",
    );
  });

  it("write the same file they read", () => {
    const page = readPage(FILE);
    const again = writePage({
      ...page,
      markdown: writeColumns(readColumns(page.markdown)),
    });
    expect(again).toBe(FILE);
  });

  it("change the number of columns without losing text", () => {
    const columns = ["one", "two", "three"];
    expect(withColumnCount(columns, 4)).toEqual(["one", "two", "three", ""]);
    expect(withColumnCount(columns, 2)).toEqual(["one", "two\n\nthree"]);
    expect(withColumnCount(["one", "", ""], 2)).toEqual(["one", ""]);
  });

  it("are laid out in the shape of their sheet", () => {
    expect(posterLayout(DEFAULT_POSTER)).toEqual({ width: 841, height: 1189 });
    expect(posterLayout({ size: "a2", landscape: true })).toEqual({
      width: 1189,
      height: 841,
    });
    expect(posterLayout({ size: "in36x48", landscape: false })).toEqual({
      width: 841,
      height: 1121,
    });
    expect(posterSheet({ size: "a1", landscape: true })).toEqual({
      width: 841,
      height: 594,
    });
  });

  it("say how small their smallest text is when printed", () => {
    expect(smallestPoints(DEFAULT_POSTER)).toBe(23);
    expect(smallestPoints({ ...DEFAULT_POSTER, small: true })).toBe(19);
    expect(smallestPoints({ ...DEFAULT_POSTER, size: "a1" })).toBe(16);
    expect(readableFrom(23)).toBe(1.5);
    expect(readableFrom(32)).toBe(2);
    expect(readableFrom(4)).toBe(0.5);
  });
});
