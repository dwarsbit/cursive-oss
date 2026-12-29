import { describe, expect, it } from "vitest";
import type { Entry, Field } from "@scholarkit/editor/lib/database";
import { writePage } from "@scholarkit/editor/lib/page-file";
import { fillMessages, fillTask } from "./fill";

const entry: Entry = {
  path: "Reading list/Logg 2019.md",
  title: "Algorithm appreciation",
  values: { status: "To read", year: 2019, sample: null },
  words: 40,
  excerpt: "",
};
const source = writePage({
  title: "Algorithm appreciation",
  properties: "status: To read\nyear: 2019",
  markdown:
    "Six experiments with 1,260 people found that people prefer advice from an algorithm.\n",
});
const sample: Field = { key: "sample", name: "Sample", kind: "text" };

describe("Fill column", () => {
  it("asks about one entry, with its page and other values", () => {
    const [system, user] = fillMessages(
      sample,
      "The number of participants",
      entry,
      source,
    );
    expect(system.content).toContain("UNKNOWN");
    expect(user.content).toContain("What to fill in: The number of participants");
    expect(user.content).toContain("year: 2019");
    expect(user.content).toContain("Six experiments with 1,260 people");
    expect(user.content).not.toContain("---");
  });

  it("names the options a select can take", () => {
    const method: Field = {
      key: "method",
      kind: "select",
      options: [
        { name: "Survey", color: "violet" },
        { name: "Experiment", color: "rust" },
      ],
    };
    expect(fillMessages(method, "", entry, source)[0].content).toContain(
      "Survey; Experiment",
    );
  });

  it("asks about every entry in one task, which says which entry each answer is for", () => {
    const place = { project: "p1", path: "Reading list.md" };
    const task = fillTask("Sample", place, sample, "", [{ entry, source }]);
    expect(task).toMatchObject({
      app: "cursive",
      kind: "fill",
      place,
      data: { field: sample, entries: [entry.path] },
      // A short, simple job: the small model will do.
      work: { kind: "turns", turns: [{ size: "small" }] },
    });
  });
});
