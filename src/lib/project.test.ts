import { describe, expect, it } from "vitest";
import {
  ancestorsOf,
  buildTree,
  countPages,
  fileNameFor,
  freeFilePath,
  freePath,
  orderPages,
  pageOrder,
  removeFrom,
  renameIn,
  untitledPath,
  type Project,
  type TreeNode,
} from "./project";

const project: Project = {
  name: "Research notes",
  folders: ["Thesis", "Thesis/Literature", "Empty"],
  pages: {
    "Thesis/Pilot study plan.md": "---\ntitle: Pilot study plan\n---\n\nText.",
    "Thesis/Literature/smith.md": "---\ntitle: Smith 2024\n---\n",
    "Thesis/Chapter outline.md": "No front matter.",
    "Reading list.md": "---\ntitle: Reading list\n---\n",
    "ideas.md": "",
  },
};

const outline = (nodes: TreeNode[], depth = 0): string[] =>
  nodes.flatMap((node) => [
    `${"  ".repeat(depth)}${node.kind === "folder" ? "+" : "-"} ${node.label}`,
    ...outline(node.children, depth + 1),
  ]);

describe("untitledPath", () => {
  it("leaves out names that links to no page have", () => {
    const pages = { "Diary.md": "- [[Untitled]]\n- [[ideas]]", "ideas.md": "" };
    const diary: Project = { name: "Diary", folders: [], pages };
    expect(untitledPath(diary, "", "Untitled")).toBe("Untitled 2.md");
    expect(untitledPath(diary, "Notes", "Untitled")).toBe("Notes/Untitled 2.md");
    expect(untitledPath(project, "", "Untitled")).toBe("Untitled.md");
  });
});

describe("buildTree", () => {
  it("lists folders first, then pages, each by name", () => {
    expect(outline(buildTree(project))).toEqual([
      "+ Empty",
      "+ Thesis",
      "  + Literature",
      "    - Smith 2024",
      "  - Chapter outline",
      "  - Pilot study plan",
      "- ideas",
      "- Reading list",
    ]);
  });

  it("makes the folders of a page that are not listed", () => {
    const tree = buildTree({ name: "", folders: [], pages: { "a/b/c.md": "" } });
    expect(outline(tree)).toEqual(["+ a", "  + b", "    - c"]);
  });

  it("leaves out the text read from a picture", () => {
    const tree = buildTree({
      name: "",
      folders: [],
      pages: {
        "a.md": "",
        "Board.jpg.scholarkit-text.md": "---\nkind: scholarkit-text\n---\n",
      },
    });
    expect(outline(tree)).toEqual(["- a"]);
  });

  it("counts the pages in a folder at any depth", () => {
    const thesis = buildTree(project).find((node) => node.label === "Thesis")!;
    expect(countPages(thesis)).toBe(3);
  });
});

describe("page order", () => {
  const project: Project = {
    name: "P",
    folders: ["A"],
    pages: {
      "Beta.md": "---\ntitle: Beta\n---\n",
      "Alpha.md": "---\ntitle: Alpha\n---\n",
      "Gamma.md": "---\ntitle: Gamma\norder: 1\n---\n",
    },
  };

  it("puts ordered pages first, in order, then the rest by name", () => {
    expect(buildTree(project).map((node) => node.label)).toEqual([
      "A",
      "Gamma",
      "Alpha",
      "Beta",
    ]);
  });

  it("numbers a folder's pages in the order given and skips the ones in place", () => {
    const writes = orderPages(project, ["Gamma.md", "Beta.md", "Alpha.md"]);
    expect(writes.map(([path]) => path)).toEqual(["Beta.md", "Alpha.md"]);
    expect(writes[0][1]).toMatch(/^---\ntitle: Beta\norder: 2\n---\n/);
    const next = {
      ...project,
      pages: { ...project.pages, ...Object.fromEntries(writes) },
    };
    expect(pageOrder(next.pages["Alpha.md"])).toBe(3);
    expect(buildTree(next).map((node) => node.label)).toEqual([
      "A",
      "Gamma",
      "Beta",
      "Alpha",
    ]);
  });
});

describe("fileNameFor", () => {
  it("keeps a readable name", () => {
    expect(fileNameFor("Pilot study plan")).toBe("Pilot study plan");
    expect(fileNameFor("Über die Methode")).toBe("Über die Methode");
  });

  it("takes out what a file name can't hold", () => {
    expect(fileNameFor('Notes: week 46/47 "draft"?')).toBe("Notes week 46 47 draft");
    expect(fileNameFor("  .hidden.  ")).toBe("hidden");
  });

  it("falls back to Untitled", () => {
    expect(fileNameFor("")).toBe("Untitled");
    expect(fileNameFor("???")).toBe("Untitled");
    expect(fileNameFor("CON")).toBe("Untitled");
  });
});

describe("freePath", () => {
  it("takes the name when it is free", () => {
    expect(freePath(project, "Thesis", "Methods", ".md")).toBe("Thesis/Methods.md");
    expect(freePath(project, "", "Teaching", "")).toBe("Teaching");
  });

  it("numbers a name that is taken, whatever its case", () => {
    expect(freePath(project, "", "reading list", ".md")).toBe("reading list 2.md");
    expect(freePath(project, "", "Thesis", "")).toBe("Thesis 2");
  });

  it("lets a page keep its own path", () => {
    expect(freePath(project, "", "Reading list", ".md", "Reading list.md")).toBe(
      "Reading list.md",
    );
  });
});

describe("renameIn and removeFrom", () => {
  it("moves a folder with everything in it", () => {
    const next = renameIn(project, "Thesis", "Dissertation");
    expect(next.folders).toEqual(["Dissertation", "Dissertation/Literature", "Empty"]);
    expect(Object.keys(next.pages)).toContain("Dissertation/Literature/smith.md");
    expect(Object.keys(next.pages)).not.toContain("Thesis/Literature/smith.md");
  });

  it("moves one page and leaves a longer name alone", () => {
    const next = renameIn(project, "ideas.md", "Ideas for later.md");
    expect(Object.keys(next.pages)).toContain("Ideas for later.md");
    expect(next.pages["Reading list.md"]).toBe(project.pages["Reading list.md"]);
  });

  it("deletes a folder with everything in it", () => {
    const next = removeFrom(project, "Thesis");
    expect(next.folders).toEqual(["Empty"]);
    expect(Object.keys(next.pages)).toEqual(["Reading list.md", "ideas.md"]);
  });
});

describe("ancestorsOf", () => {
  it("lists the folders around a page, outermost first", () => {
    expect(ancestorsOf("Thesis/Literature/smith.md")).toEqual([
      "Thesis",
      "Thesis/Literature",
    ]);
    expect(ancestorsOf("ideas.md")).toEqual([]);
  });
});

describe("freeFilePath", () => {
  it("counts up when a name is taken, and keeps both endings of a small app’s picture", () => {
    const withFiles: Project = {
      ...project,
      files: [
        "attachments/chart.png",
        "attachments/Study design.figure.svg",
        "attachments/Plot.formula.svg",
        "attachments/Late train.logic.svg",
      ],
    };
    expect(freeFilePath(withFiles, "chart.png")).toBe("attachments/chart 2.png");
    expect(freeFilePath(withFiles, "model.v2.png")).toBe("attachments/model.v2.png");
    expect(freeFilePath(withFiles, "Study design.figure.svg")).toBe(
      "attachments/Study design 2.figure.svg",
    );
    expect(freeFilePath(withFiles, "Late train.logic.svg")).toBe(
      "attachments/Late train 2.logic.svg",
    );
    expect(freeFilePath(withFiles, "Plot.formula.svg")).toBe(
      "attachments/Plot 2.formula.svg",
    );
  });
});
