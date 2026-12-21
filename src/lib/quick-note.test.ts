// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { readPage } from "@scholarkit/editor/lib/page-file";
import { noteRecent } from "./phone";
import type { Project } from "./project";
import { noteChoices, noteTitle, writeNote } from "./quick-note";

const page = (title: string, markdown: string) =>
  `---\ntitle: ${title}\n---\n\n${markdown}\n`;

const project: Project = {
  name: "Notes",
  folders: ["Lectures", "attachments"],
  files: [],
  pages: {
    "Lectures/Week 3.md": page("Week 3", "Kant."),
    "Lectures/Talk.md": page("Talk", "# Slides").replace(
      "---\n\n",
      "type: presentation\n---\n\n",
    ),
  },
};

beforeEach(() => localStorage.clear());

describe("quick notes", () => {
  it("go to a new page, in a folder, or at the end of a page opened lately", () => {
    noteRecent("p", "Lectures/Week 3.md");
    noteRecent("p", "Lectures/Talk.md");
    expect(noteChoices("p", project).map((choice) => choice.label)).toEqual([
      "New page",
      "New page in Lectures",
      "End of Week 3",
    ]);
  });

  it("are titled by what was typed, or by their first line", () => {
    expect(noteTitle("Seminar question", "Does it?")).toBe("Seminar question");
    expect(noteTitle("", "Read Korsgaard\nOn lying")).toBe("Read Korsgaard");
  });

  it("make a page of their own", () => {
    const note = writeNote(
      project,
      { kind: "new", folder: "Lectures" },
      "",
      "Read Korsgaard\nOn lying.",
    );
    expect(note?.path).toBe("Lectures/Read Korsgaard.md");
    const written = readPage(note!.source);
    expect(written.title).toBe("Read Korsgaard");
    expect(written.markdown.trim()).toBe("On lying.");
  });

  it("go at the end of a page under their title", () => {
    const note = writeNote(
      project,
      { kind: "page", path: "Lectures/Week 3.md" },
      "Question",
      "Does it?",
    );
    expect(readPage(note!.source).markdown).toBe("Kant.\n\n## Question\n\nDoes it?\n");
  });
});
