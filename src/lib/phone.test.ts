// @vitest-environment happy-dom
import { whenLabel } from "@scholarkit/mobile";
import { beforeEach, describe, expect, it } from "vitest";
import {
  phoneOffers,
  writableOnPhone,
  crumbsOf,
  lastPage,
  noteLastPage,
  noteRecent,
  pageKind,
  recentLine,
  recentPages,
  renameRecent,
  searchPages,
} from "./phone";
import type { Project } from "./project";

const page = (title: string, markdown = "", properties = "") =>
  `---\ntitle: ${title}\n${properties}---\n\n${markdown}\n`;

const project: Project = {
  name: "Moral philosophy",
  folders: [],
  files: [],
  pages: {
    "Course overview.md": page("Course overview", "What we read this term."),
    "Lectures/Week 3.md": page("Week 3: Kant", "The categorical imperative."),
    "Lectures/Week 3 talk.md": page(
      "Week 3 talk",
      "# Kant\n\n---\n\n# Duty",
      "type: presentation\n",
    ),
    "Kant basics.md": page("Kant basics", "```quiz\nWhat is a maxim?\n```"),
    "Utilitarianism.md": page("Mill", "Kant disagreed."),
  },
};

describe("the phone's pages", () => {
  beforeEach(() => localStorage.clear());

  it("tells slides, quizzes and notes apart", () => {
    expect(pageKind(project.pages["Lectures/Week 3 talk.md"])).toBe("slides");
    expect(pageKind(project.pages["Kant basics.md"])).toBe("quiz");
    expect(pageKind(project.pages["Course overview.md"])).toBe("page");
  });

  it("searches titles first, then the text, by every word", () => {
    expect(searchPages(project, "kant")).toEqual([
      "Kant basics.md",
      "Lectures/Week 3.md",
      "Utilitarianism.md",
      "Lectures/Week 3 talk.md",
    ]);
    expect(searchPages(project, "kant imperative")).toEqual(["Lectures/Week 3.md"]);
    expect(searchPages(project, "  ")).toEqual([]);
  });

  it("names where a page is", () => {
    expect(crumbsOf("Lectures/Week 3.md", project.pages["Lectures/Week 3.md"])).toBe(
      "Lectures / Week 3: Kant",
    );
  });

  it("keeps the pages opened last, edited ones marked, gone ones out", () => {
    noteRecent("p1", "Course overview.md", false, 1_000);
    noteRecent("p1", "Lectures/Week 3.md", true, 2_000);
    noteRecent("p1", "Course overview.md", false, 3_000);
    noteRecent("p1", "Gone.md", false, 4_000);
    renameRecent("p1", "Gone.md", null);
    expect(recentPages("p1", project.pages)).toEqual([
      { path: "Course overview.md", at: 3_000 },
      { path: "Lectures/Week 3.md", at: 2_000, edited: true },
    ]);
    expect(recentPages("p2", project.pages)).toEqual([]);
  });

  it("says when, as a list does", () => {
    const now = new Date(2026, 11, 21, 17, 0).getTime();
    expect(whenLabel(now - 20_000, now)).toBe("just now");
    expect(whenLabel(now - 10 * 60_000, now)).toBe("10 min. ago");
    expect(whenLabel(new Date(2026, 11, 20, 9, 0).getTime(), now)).toBe("yesterday");
    expect(recentLine({ path: "a.md", at: now - 10 * 60_000, edited: true }, now)).toBe(
      "Edited 10 min. ago",
    );
  });
});

describe("phone blocks", () => {
  it("offers the blocks that fit a phone", () => {
    expect(phoneOffers({ id: "to-do" })).toBe(true);
    expect(phoneOffers({ id: "image" })).toBe(true);
    expect(phoneOffers({ id: "symbol" })).toBe(true);
    expect(phoneOffers({ id: "table" })).toBe(false);
    expect(phoneOffers({ id: "quiz" })).toBe(false);
  });

  it("writes in pages of notes only", () => {
    expect(writableOnPhone("page")).toBe(true);
    for (const kind of ["slides", "poster", "database", "quiz"] as const)
      expect(writableOnPhone(kind)).toBe(false);
  });
});

describe("Continue writing", () => {
  beforeEach(() => localStorage.clear());

  it("goes on with the page last open on the phone", () => {
    expect(lastPage()).toBeNull();
    noteLastPage("p1", "Course overview.md", "Course overview", 1_000);
    noteLastPage("p2", "Lectures/Week 3.md", "Week 3: Kant", 2_000);
    expect(lastPage()).toEqual({
      project: "p2",
      place: "Lectures/Week 3.md",
      title: "Week 3: Kant",
      at: 2_000,
    });
  });

  it("starts afresh when what was kept can't be read", () => {
    localStorage.setItem("cursive.phone.last-page", "{");
    expect(lastPage()).toBeNull();
  });
});
