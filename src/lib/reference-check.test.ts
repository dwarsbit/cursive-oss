import type { FoundVersion } from "@scholarkit/assistant";
import {
  changeReference,
  emptyReference,
  pageReferences,
  toBibliographyFence,
  writeBibliography,
  type Reference,
} from "@scholarkit/editor/references/reference";
import { describe, expect, it } from "vitest";
import { projectWorks, withFound } from "./reference-check";

const ref = (key: string, change: Partial<Reference>): Reference => ({
  ...emptyReference(key),
  type: "article",
  title: `The title of ${key}`,
  author: ["Shu, Lisa L."],
  year: "2012",
  ...change,
});
const version: FoundVersion = {
  type: "article",
  author: [],
  editor: [],
  title: "RCTs to Scale",
  year: "2022",
  container: "Econometrica",
  publisher: "The Econometric Society",
  place: "",
  volume: "90",
  issue: "1",
  pages: "81-116",
  doi: "10.3982/ecta18709",
  url: "",
  isbn: "",
  arxiv: "",
  pmid: "",
};

describe("projectWorks", () => {
  it("has a work that several pages cite once, with every copy", () => {
    const works = projectWorks([
      { path: "a.md", refs: [ref("shu2012", { doi: "10.1073/PNAS.1" })] },
      {
        path: "b.md",
        refs: [
          ref("shu", { doi: "https://doi.org/10.1073/pnas.1" }),
          ref("other", { year: "" }),
        ],
      },
    ]);
    expect(works.map((work) => [work.label, work.copies])).toEqual([
      [
        "Shu 2012",
        [
          { path: "a.md", key: "shu2012" },
          { path: "b.md", key: "shu" },
        ],
      ],
      ["Shu", [{ path: "b.md", key: "other" }]],
    ]);
  });

  it("knows a preprint by its address and a working paper by its number", () => {
    const works = projectWorks([
      {
        path: "a.md",
        refs: [
          ref("a", { type: "webpage", url: "https://arxiv.org/abs/1706.03762v5" }),
          ref("b", { type: "report", genre: "Working Paper 27594", publisher: "NBER" }),
        ],
      },
    ]);
    expect(works.map(({ arxiv, container }) => [arxiv, container])).toEqual([
      ["1706.03762v5", ""],
      ["", "Working Paper 27594"],
    ]);
  });
});

describe("withFound", () => {
  const paper = ref("rcts", {
    type: "report",
    genre: "Working Paper 27594",
    publisher: "NBER",
    doi: "10.3386/w27594",
    url: "https://www.nber.org/papers/w27594",
    binder: { id: "b", name: "Thesis", item: "i", path: "items/a.md", version: "1" },
  });

  it("adds only a DOI", () => {
    const found = { kind: "doi" as const, version };
    expect(withFound(paper, found)).toEqual({ ...paper, doi: "10.3982/ecta18709" });
  });

  it("changes the page's reference and leaves its key, its link and the rest of the page", () => {
    const page = [
      "Outside the lab effects are smaller [@rcts].",
      toBibliographyFence(writeBibliography([ref("shu", {}), paper])),
      "After it.",
    ].join("\n\n");
    const next = changeReference(page, "rcts", (own) =>
      withFound(own, { kind: "published", version }),
    );
    expect(next.startsWith("Outside the lab effects are smaller [@rcts].")).toBe(true);
    expect(next.endsWith("After it.")).toBe(true);
    const [shu, rcts] = pageReferences(next);
    expect(shu).toEqual(ref("shu", {}));
    expect(rcts).toMatchObject({
      key: "rcts",
      type: "article",
      title: "The title of rcts",
      container: "Econometrica",
      year: "2022",
      genre: "",
      url: "",
      binder: { item: "i" },
    });
  });
});
