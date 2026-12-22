import { describe, expect, it } from "vitest";
import { findLinks, linkIndex } from "@scholarkit/editor/lib/links";
import { readPage } from "@scholarkit/editor/lib/page-file";
import { citedKeys, pageReferences } from "@scholarkit/editor/references/reference";
import { isPresentation, readDeck } from "@/slides/deck";
import { isPoster, readColumns } from "@/posters/poster";
import { readAssignment, readQuiz } from "@scholarkit/editor/tutorial/blocks";
import {
  CURSIVE_BLANK,
  CURSIVE_TEMPLATES,
  TEMPLATE_TILES,
} from "@scholarkit/account-menu/starts";
import { BLANK, FEATURED, tileOf } from "@/components/StartTemplates";
import { TEMPLATES, templatePages } from "./index";

const fences = (markdown: string, name: string) =>
  [
    ...markdown.matchAll(new RegExp(`^\`\`\`${name}\\n([\\s\\S]*?)\\n\`\`\`$`, "gm")),
  ].map((match) => match[1]);

describe("project templates", () => {
  it("are the ones the Scholarkit home offers, with the same tiles first", () => {
    const [blank, ...offered] = CURSIVE_TEMPLATES;
    expect(blank.id).toBe(CURSIVE_BLANK);
    expect(CURSIVE_BLANK).toBe(BLANK);
    expect(offered.slice(0, TEMPLATE_TILES.cursive - 1).map(({ id }) => id)).toEqual(
      FEATURED,
    );
    expect(offered.map(({ id }) => id).sort()).toEqual(
      TEMPLATES.map(({ id }) => id).sort(),
    );
    for (const template of offered) expect(tileOf(template.id)).toMatchObject(template);
  });

  it("each have a name, a description and pages", () => {
    expect(new Set(TEMPLATES.map((template) => template.id)).size).toBe(
      TEMPLATES.length,
    );
    for (const template of TEMPLATES) {
      expect(template.description).toMatch(/\.$/);
      expect(Object.keys(templatePages(template.id)).length).toBeGreaterThan(0);
    }
  });

  it("name each page's file after its title", () => {
    for (const template of TEMPLATES) {
      for (const [path, source] of Object.entries(templatePages(template.id))) {
        expect(path.split("/").pop()).toBe(`${readPage(source).title}.md`);
      }
    }
  });

  it("link only to pages they hold, and cite only works they keep", () => {
    for (const template of TEMPLATES) {
      const pages = templatePages(template.id);
      const index = linkIndex(pages);
      for (const [path, source] of Object.entries(pages)) {
        for (const link of findLinks(source)) {
          expect(
            index.resolve(link.target),
            `${path}: [[${link.target}]]`,
          ).toBeTruthy();
        }
        const kept = pageReferences(source).map((reference) => reference.key);
        for (const key of citedKeys(source)) {
          expect(kept, `${path}: @${key}`).toContain(key);
        }
      }
    }
  });

  it("fill in the day the project is made", () => {
    const pages = templatePages("lecture-notes", new Date(2026, 10, 13));
    expect(pages["Lectures/Lecture 1.md"]).toContain("date: 2026-11-13");
    for (const template of TEMPLATES) {
      expect(Object.values(templatePages(template.id)).join("\n")).not.toContain("{{");
    }
  });

  it("end the course module with an assignment", () => {
    const all = Object.values(templatePages("course-module")).join("\n");
    expect(fences(all, "assignment")).toHaveLength(1);
  });

  it("hold what their kind is for", () => {
    for (const template of TEMPLATES) {
      const pages = Object.values(templatePages(template.id));
      if (template.kind === "presentation") {
        const poster = pages.map(readPage).find(isPoster);
        if (poster) {
          expect(readColumns(poster.markdown).length, template.id).toBeGreaterThan(1);
        } else {
          const deck = pages.map(readPage).find(isPresentation);
          expect(readDeck(deck?.markdown ?? "").length, template.id).toBeGreaterThan(5);
        }
      }
      if (template.kind === "tutorial") {
        const all = pages.join("\n");
        const quizzes = fences(all, "quiz").map(readQuiz);
        expect(quizzes.length).toBeGreaterThan(0);
        for (const quiz of quizzes) expect(quiz?.answer).toEqual([1]);
        for (const assignment of fences(all, "assignment").map(readAssignment)) {
          expect(assignment?.points).toBe(10);
          expect(assignment?.files).toBe(true);
        }
      }
    }
  });
});
