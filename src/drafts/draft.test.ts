import { describe, expect, it } from "vitest";
import { readPage } from "@scholarkit/editor/lib/page-file";
import { readDeck, writeDeck } from "@/slides/deck";
import { readColumns, readPosterSettings } from "@/posters/poster";
import {
  draftMessages,
  draftOf,
  draftSources,
  intoColumns,
  jsonIn,
  keepDraft,
  draftOfTask,
  draftTask,
  posterFile,
  talkFile,
  type PosterOptions,
  type TalkOptions,
} from "./draft";
import { numbersNotIn, readPaper } from "./paper";

const PAPER = [
  "## 1 Introduction",
  "",
  "Nurses decide urgency within minutes [@hoff2021].",
  "",
  "## 4.1 Agreement",
  "",
  "Nurses agreed with correct advice in 78% of cases with reasons, against 61% without.",
  "",
  "![Agreement with the advice](figures/agreement.svg){#fig-agreement}",
  "",
  "| Group | n |",
  "| --- | --- |",
  "| Junior | 52 |",
  "",
  ": Participants {#tbl-participants}",
  "",
  "```r",
  "## not a heading",
  "```",
].join("\n");

describe("a paper", () => {
  const paper = readPaper(PAPER);

  it("has its sections, figures and tables", () => {
    expect(paper.sections).toEqual(["1 Introduction", "4.1 Agreement"]);
    expect(paper.figures).toEqual([
      {
        id: "F1",
        label: "Figure 1",
        caption: "Agreement with the advice",
        file: "figures/agreement.svg",
        markdown: "![Agreement with the advice](figures/agreement.svg){#fig-agreement}",
        section: "4.1 Agreement",
      },
    ]);
    expect(paper.tables).toHaveLength(1);
    expect(paper.tables[0]!.caption).toBe("Participants");
    expect(paper.tables[0]!.markdown).toBe(
      "| Group | n |\n| --- | --- |\n| Junior | 52 |\n\n: Participants {#tbl-participants}",
    );
  });

  it("marks figures and tables by their ids for the model", () => {
    expect(paper.text).toContain("[F1: Agreement with the advice]");
    expect(paper.text).toContain("[T1: Participants]\n| Group | n |");
    expect(paper.text).not.toContain("\n: Participants");
  });

  it("finds the numbers a draft has and the paper doesn't", () => {
    expect(
      numbersNotIn("78% against 61%, a gap of 17 points, 3 slides", PAPER),
    ).toEqual(["17"]);
    expect(numbersNotIn("See [@lee2020, p. 44] and @fig-12x.", PAPER)).toEqual([]);
  });
});

const TALK: TalkOptions = {
  kind: "talk",
  minutes: 15,
  audience: "specialists",
  notes: true,
  questions: true,
  use: ["F1"],
};

describe("a drafted talk", () => {
  const paper = readPaper(PAPER);

  it("asks for the talk's slides from the paper alone", () => {
    const [system, user] = draftMessages(
      "Triage trust",
      paper,
      TALK,
      "authors: A. Visser",
    );
    expect(system!.content).toContain("15-minute conference talk");
    expect(system!.content).toContain("About 11 slides");
    expect(system!.content).toContain("Never add a number");
    expect(user!.content).toContain("F1: Figure 1, Agreement with the advice");
    expect(user!.content).not.toContain("T1: Table 1");
    expect(user!.content).toContain("Paper: Triage trust\nAuthors: A. Visser\n");
  });

  it("is made from the task's answer alone, without the paper's text", () => {
    const source = { title: "", properties: "author: A. Visser", markdown: "" };
    const task = draftTask({ project: "p1" }, "Notes/Paper.md", source, paper, POSTER);
    expect(task).toMatchObject({
      kind: "draft-poster",
      name: "Paper",
      place: { project: "p1", path: "Notes/Paper.md" },
    });
    expect(JSON.stringify(task.data)).not.toContain(JSON.stringify(paper.text));
    const reply = (content: string) => [
      { reply: { role: "assistant" as const, content } },
    ];
    const { paperPath, file } = draftOfTask({
      data: task.data!,
      answers: reply(
        '{"title": "Trust", "sections": [{"heading": "Results", "body": "78%"}]}',
      ),
    });
    expect(paperPath).toBe("Notes/Paper.md");
    expect(file).toContain("A. Visser");
    expect(file).toContain("## Results");
    expect(() =>
      draftOfTask({ data: task.data!, answers: reply("Sorry, I can't.") }),
    ).toThrow("incomplete");
  });

  it("becomes a presentation with each slide's source", () => {
    const answer = `Here it is:\n\`\`\`json\n${JSON.stringify({
      slides: [
        {
          layout: "title",
          heading: "Nurses trust reasons",
          points: ["A. Visser"],
          from: "",
        },
        {
          layout: "content",
          heading: "Nurses followed correct advice more",
          points: ["78% with reasons", "61% without"],
          figure: "F1",
          table: "T1",
          notes: "Start with the gap.",
          from: "4.1 agreement",
        },
        { layout: "content", heading: "Again", figure: "F1", from: "Made up" },
      ],
    })}\n\`\`\``;
    const made = talkFile(answer, paper, "Paper.md", "Talk on Paper", TALK)!;
    expect(made.slides).toBe(3);
    const page = readPage(made.file);
    expect(page.title).toBe("Talk on Paper");
    expect(draftOf(page.properties)).toBe("Paper.md");
    const slides = readDeck(page.markdown);
    expect(slides[0]!.layout).toBe("title");
    expect(slides[0]!.body).toBe("# Nurses trust reasons\n\nA. Visser");
    expect(slides[1]!.from).toBe("4.1 Agreement");
    expect(slides[1]!.notes).toBe("Start with the gap.");
    // The paper's own figure; a table that wasn't chosen stays out.
    expect(slides[1]!.body).toContain("{#fig-agreement}");
    expect(slides[1]!.body).not.toContain("| Group");
    // A figure is used once, and a section the paper doesn't have is no source.
    expect(slides[2]!.body).toBe("## Again");
    expect(slides[2]!.from).toBeUndefined();
  });

  it("is null when the answer holds no slides", () => {
    expect(talkFile("Sorry, I can't.", paper, "Paper.md", "T", TALK)).toBeNull();
    expect(jsonIn("{broken")).toBeNull();
  });

  it("loses its marks when it is kept", () => {
    const made = talkFile(
      JSON.stringify({
        slides: [{ heading: "One", points: ["a"], from: "1 Introduction" }],
      }),
      paper,
      "Paper.md",
      "Talk",
      TALK,
    )!;
    expect(made.file).toContain('from: "1 Introduction"');
    const kept = keepDraft(made.file);
    expect(kept).not.toContain("from:");
    expect(kept).not.toContain("draft:");
    expect(kept).toContain("type: presentation");
  });
});

const POSTER: PosterOptions = {
  kind: "poster",
  size: "a1",
  landscape: true,
  columns: 3,
  use: ["F1", "T1"],
};

describe("a drafted poster", () => {
  const paper = readPaper(PAPER);
  const source = readPage(
    "---\ntitle: Paper\nauthors: A. Visser, B. Kaya\n---\n\n" + PAPER,
  );

  it("becomes a poster with its sections in columns", () => {
    const answer = JSON.stringify({
      title: "Nurses follow advice that shows its reasons",
      sections: [
        {
          heading: "Background",
          body: "Nurses decide fast [@hoff2021].",
          from: "1 Introduction",
        },
        {
          heading: "Results: agreement",
          body: "78% against 61%.",
          figure: "F1",
          from: "4.1 Agreement",
        },
        { heading: "Who took part", body: "", table: "T1", from: "4.1 Agreement" },
        { heading: "What it means", body: "Show reasons." },
      ],
    });
    const made = posterFile(answer, paper, "Paper.md", source, POSTER)!;
    expect(made.sections).toBe(4);
    const page = readPage(made.file);
    expect(page.title).toBe("Nurses follow advice that shows its reasons");
    const settings = readPosterSettings(page.properties);
    expect(settings.size).toBe("a1");
    expect(settings.landscape).toBe(true);
    expect(settings.authors).toBe("A. Visser, B. Kaya");
    expect(draftOf(page.properties)).toBe("Paper.md");
    expect([...draftSources(page.properties)]).toEqual([
      ["Background", "1 Introduction"],
      ["Results: agreement", "4.1 Agreement"],
      ["Who took part", "4.1 Agreement"],
    ]);
    const columns = readColumns(page.markdown);
    expect(columns).toHaveLength(3);
    expect(columns.join("\n")).toContain("{#tbl-participants}");

    const kept = readPage(keepDraft(made.file));
    expect(draftOf(kept.properties)).toBeNull();
    expect(draftSources(kept.properties).size).toBe(0);
    expect(readPosterSettings(kept.properties).authors).toBe("A. Visser, B. Kaya");
    expect(kept.markdown).toBe(page.markdown);
  });

  it("fills every column, in order", () => {
    expect(intoColumns(["a", "b", "c", "d", "e"], 3)).toHaveLength(3);
    expect(intoColumns(["a", "b"], 3)).toEqual(["a", "b", ""]);
    expect(intoColumns(["a", "b", "c", "d"], 2).join("|")).toBe("a\n\nb|c\n\nd");
  });
});

describe("a slide's source", () => {
  it("is kept in the slide's settings", () => {
    const markdown = writeDeck([
      {
        layout: "content",
        small: false,
        body: "## One",
        notes: "",
        from: 'Section "2"',
      },
    ]);
    expect(markdown).toContain('from: "Section \\"2\\""');
    expect(readDeck(markdown)[0]!.from).toBe('Section "2"');
  });
});
