import { describe, expect, it, vi } from "vitest";
import type { SendTurn } from "@scholarkit/assistant";
import type { Entry, Field } from "@scholarkit/editor/lib/database";
import { writePage } from "@scholarkit/editor/lib/page-file";
import { fillMessages, fillValue } from "./fill";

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

  it("reads the answer for the property's kind", async () => {
    const send = vi.fn<SendTurn>(async () => ({
      role: "assistant" as const,
      content: "6 experiments, N = 1,260",
    }));
    const signal = new AbortController().signal;
    expect(await fillValue(send, sample, "", entry, source, signal)).toBe(
      "6 experiments, N = 1,260",
    );
    expect(send.mock.calls[0][1]).toEqual([]);
    // A short, simple job: the small model will do.
    expect(send.mock.calls[0][4]).toEqual({ small: true });
    expect(
      await fillValue(send, { key: "n", kind: "number" }, "", entry, source, signal),
    ).toBe(6);
    send.mockResolvedValueOnce({ role: "assistant", content: "UNKNOWN" });
    expect(await fillValue(send, sample, "", entry, source, signal)).toBeNull();
  });
});
