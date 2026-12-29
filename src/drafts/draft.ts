import type { TaskPlace, TaskRequest, TaskResult } from "@scholarkit/account-menu";
import { answerText, type ChatMessage } from "@scholarkit/assistant";
import { t } from "@scholarkit/i18n";
import { readPage, writePage, type Page } from "@scholarkit/editor/lib/page-file";
import { readDeck, writeDeck, type Layout, type Slide } from "@/slides/deck";
import {
  DEFAULT_POSTER,
  readProperty,
  setProperty,
  writeColumns,
  writePosterSettings,
  type PosterSettings,
  type PosterSize,
} from "@/posters/poster";
import { pageName } from "@/lib/project";
import type { Paper } from "./paper";

/**
 * Drafting a talk or a poster from a paper: one model call that answers
 * with the draft as JSON, which becomes a new presentation or poster page
 * next to the paper. The paper doesn't change.
 *
 * Until the author keeps it, a draft says where it came from: `draft:`
 * in its front matter names the paper, each slide's `slide` block has
 * `from:` with the paper's section, and a poster lists its sections'
 * sources under `draft-sources:`.
 */

export type TalkMinutes = 10 | 15 | 20;

export interface TalkOptions {
  kind: "talk";
  minutes: TalkMinutes;
  audience: "specialists" | "mixed";
  notes: boolean;
  questions: boolean;
  /** The figures and tables to use, by id: F1, T2. */
  use: string[];
}

export interface PosterOptions {
  kind: "poster";
  size: PosterSize;
  landscape: boolean;
  columns: number;
  use: string[];
}

export type DraftOptions = TalkOptions | PosterOptions;

/** About how many slides a talk of this length holds. */
export const slidesFor = (minutes: TalkMinutes) => ({ 10: 8, 15: 11, 20: 14 })[minutes];

/** The most of a paper the model reads. */
const MAX_PAPER = 80_000;

const RULES = `Use only what the paper says: its text, numbers, figures, tables and citations. Never add a number, a claim or a source the paper doesn't have, and copy every number exactly as the paper writes it. Copy citations exactly as the paper writes them, such as [@lee2020]. Write short, plain sentences, in the language of the paper. Answer with the JSON only: no other text, no code fence.`;

function listOf(paper: Paper, use: string[]): string {
  const lines = [
    ...paper.figures
      .filter((figure) => use.includes(figure.id))
      .map(
        (figure) => `${figure.id}: ${figure.label}, ${figure.caption || figure.file}`,
      ),
    ...paper.tables
      .filter((table) => use.includes(table.id))
      .map(
        (table) =>
          `${table.id}: ${table.label}${table.caption ? `, ${table.caption}` : ""}`,
      ),
  ];
  return lines.length ? lines.join("\n") : "None.";
}

/** The messages that ask for a draft. */
export function draftMessages(
  title: string,
  paper: Paper,
  options: DraftOptions,
  /** The paper's front matter, for its authors and institution. */
  properties = "",
): ChatMessage[] {
  const byline = [
    [
      "Authors",
      readProperty(properties, "authors") || readProperty(properties, "author"),
    ],
    ["Institution", readProperty(properties, "affiliation")],
  ]
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}: ${value}`);
  const sections = paper.sections.length
    ? paper.sections.map((section) => `- ${section}`).join("\n")
    : "(none)";
  const shared = [
    `Paper: ${title}`,
    ...byline,
    "",
    "Its sections:",
    sections,
    "",
    "Figures and tables you may use, each at most once:",
    listOf(paper, options.use),
    "",
    "The paper, with each figure and table marked by its id:",
    paper.text.slice(0, MAX_PAPER),
  ].join("\n");

  if (options.kind === "talk") {
    const count = slidesFor(options.minutes);
    const system = `You draft a ${options.minutes}-minute conference talk from a paper in Cursive, as slides. ${RULES}

The shape:
{"slides": [{"layout": "title" | "content" | "big" | "quote", "heading": string, "points": string[], "figure": string | null, "table": string | null, "notes": string, "from": string}]}

- About ${count} slides. The first has layout "title": heading is the talk's title, points are one line with the authors and one with their institution, when the paper says them.
- "content": a heading that says the slide's point as a short sentence, and at most 4 points of at most 12 words each. A slide with a figure or a table has at most 2 points.
- "big": one number from the paper as the heading, and one point that says what it is.
- "quote": one sentence from the paper, word for word, as the only point.
- figure and table: an id from the list, or null.
- notes: ${options.notes ? "what to say, in at most 50 words." : 'always "".'}
- from: the section of the paper the slide comes from, written exactly as in the list of sections; "" for the title${options.questions ? " and questions" : ""} slide.
- The audience is ${options.audience === "specialists" ? "specialists in the field: keep the field's terms." : "a mixed room: explain each term the field uses, and lead with why it matters."}
${options.questions ? '- End with a slide of layout "title" with the heading "Questions?" and no points.' : "- End with the conclusion: no slide for questions."}`;
    return [
      { role: "system", content: system },
      { role: "user", content: shared },
    ];
  }

  const system = `You draft a conference poster from a paper in Cursive. ${RULES}

The shape:
{"title": string, "sections": [{"heading": string, "body": string, "figure": string | null, "table": string | null, "from": string}]}

- title: the poster's title, at most 12 words: the paper's main finding when it has one.
- 5 to 7 sections, in the order people read them: background, question, method, results, what it means, references.
- heading: one to four words. body: Markdown, at most 70 words, as short paragraphs or a list. The references section lists the paper's citations that the other sections use.
- figure and table: an id from the list, or null. Results get the figures.
- from: the section of the paper it comes from, written exactly as in the list of sections.
- The poster has ${options.columns} columns: write for about ${options.columns * 2} sections' worth of room in all.`;
  return [
    { role: "system", content: system },
    { role: "user", content: shared },
  ];
}

// ---------- The work in the background ----------

/** What a draft's task keeps, to make the page once the answer is in: all but the paper's text. */
interface DraftData {
  options: DraftOptions;
  paperPath: string;
  title: string;
  properties: string;
  paper: Omit<Paper, "text">;
}

/** The task that drafts from a paper: one question, answered with the draft as JSON. */
export function draftTask(
  place: TaskPlace,
  paperPath: string,
  source: Page,
  paper: Paper,
  options: DraftOptions,
): TaskRequest {
  const title = source.title.trim() || pageName(paperPath);
  const { text: _text, ...rest } = paper;
  return {
    app: "cursive",
    kind: options.kind === "talk" ? "draft-talk" : "draft-poster",
    name: title,
    place: { ...place, path: paperPath },
    data: {
      options,
      paperPath,
      title,
      properties: source.properties,
      paper: rest,
    } satisfies DraftData,
    work: {
      kind: "turns",
      turns: [
        {
          messages: draftMessages(title, paper, options, source.properties),
          json: true,
        },
      ],
    },
  };
}

/** The new page of a task that is done. Throws when the answer holds no draft. */
export function draftOfTask({ data, answers }: Pick<TaskResult, "data" | "answers">): {
  paperPath: string;
  file: string;
} {
  const { options, paperPath, title, properties, paper } = data as unknown as DraftData;
  const answer = answerText(answers[0]) ?? "";
  const whole: Paper = { ...paper, text: "" };
  const made =
    options.kind === "talk"
      ? talkFile(answer, whole, paperPath, t("Talk"), options)
      : posterFile(
          answer,
          whole,
          paperPath,
          { title, properties, markdown: "" },
          options,
        );
  if (!made)
    throw new Error(
      t("The draft came back incomplete. Try again, or ask for a shorter one."),
    );
  return { paperPath, file: made.file };
}

// ---------- The model's answer ----------

interface TalkReply {
  slides: Array<{
    layout?: string;
    heading?: string;
    points?: unknown;
    figure?: string | null;
    table?: string | null;
    notes?: string;
    from?: string;
  }>;
}

interface PosterReply {
  title?: string;
  sections: Array<{
    heading?: string;
    body?: string;
    figure?: string | null;
    table?: string | null;
    from?: string;
  }>;
}

/** The JSON in a model's answer, which may come with a fence or words around it. */
export function jsonIn(answer: string): unknown {
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(answer.slice(start, end + 1));
  } catch {
    return null;
  }
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const lines = (value: unknown) =>
  (Array.isArray(value) ? value : []).map(text).filter(Boolean);

/** A section the model named, as the paper writes it; "" when the paper has no such section. */
function sectionOf(paper: Paper, from: unknown): string {
  const name = text(from);
  if (!name) return "";
  const exact = paper.sections.find((section) => section === name);
  if (exact) return exact;
  const loose = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  return paper.sections.find((section) => loose(section) === loose(name)) ?? "";
}

/** The Markdown of a figure or table the model named, used once only. */
function pieceOf(paper: Paper, use: string[], used: Set<string>, id: unknown): string {
  const name = text(id).toUpperCase();
  if (!name || used.has(name) || !use.includes(name)) return "";
  const piece =
    paper.figures.find((figure) => figure.id === name) ??
    paper.tables.find((table) => table.id === name);
  if (!piece) return "";
  used.add(name);
  return piece.markdown;
}

const LAYOUTS: Layout[] = ["title", "content", "big", "quote"];

/** The new presentation's file, from the model's answer; null when the answer holds no slides. */
export function talkFile(
  answer: string,
  paper: Paper,
  paperPath: string,
  title: string,
  options: TalkOptions,
): { file: string; slides: number } | null {
  const reply = jsonIn(answer) as TalkReply | null;
  if (!reply || !Array.isArray(reply.slides)) return null;
  const used = new Set<string>();
  const slides: Slide[] = [];
  for (const raw of reply.slides) {
    if (!raw || typeof raw !== "object") continue;
    const layout = LAYOUTS.find((one) => one === text(raw.layout)) ?? "content";
    const heading = text(raw.heading);
    const points = lines(raw.points);
    const parts: string[] = [];
    if (layout === "title") {
      if (heading) parts.push(`# ${heading}`);
      if (points.length) parts.push(points.join("\n\n"));
    } else if (layout === "big") {
      if (heading) parts.push(`# ${heading}`);
      if (points.length) parts.push(points.join("\n\n"));
    } else if (layout === "quote") {
      const quote = points[0] ?? heading;
      if (quote) parts.push(`> ${quote}`);
    } else {
      if (heading) parts.push(`## ${heading}`);
      if (points.length) parts.push(points.map((point) => `- ${point}`).join("\n"));
    }
    const figure = pieceOf(paper, options.use, used, raw.figure);
    const table = pieceOf(paper, options.use, used, raw.table);
    if (figure) parts.push(figure);
    if (table) parts.push(table);
    if (!parts.length) continue;
    slides.push({
      layout,
      small: Boolean(table) || points.length > 4,
      body: parts.join("\n\n"),
      notes: options.notes ? text(raw.notes) : "",
      from: sectionOf(paper, raw.from) || undefined,
    });
  }
  if (!slides.length) return null;
  const page: Page = {
    title,
    properties: ["type: presentation", `draft: ${JSON.stringify(paperPath)}`].join(
      "\n",
    ),
    markdown: writeDeck(slides),
  };
  return { file: writePage(page), slides: slides.length };
}

/** How much room a section takes on a poster, roughly. */
const weightOf = (body: string) =>
  body.length +
  (/!\[/.test(body) ? 500 : 0) +
  (body.match(/^\s*\|/gm)?.length ?? 0) * 60 +
  120;

/** Sections in order, cut into `count` columns of about the same height. */
export function intoColumns(sections: string[], count: number): string[] {
  const weights = sections.map(weightOf);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const columns: string[][] = [[]];
  let filled = 0;
  sections.forEach((section, index) => {
    const column = columns[columns.length - 1];
    const target = (total * columns.length) / count;
    const left = sections.length - index;
    const columnsLeft = count - columns.length;
    // Start the next column when this one is full, or when every column left needs a section.
    if (
      column.length > 0 &&
      columnsLeft > 0 &&
      (filled + weights[index] / 2 > target || left <= columnsLeft)
    ) {
      columns.push([]);
    }
    columns[columns.length - 1].push(section);
    filled += weights[index];
  });
  while (columns.length < count) columns.push([]);
  return columns.map((column) => column.join("\n\n"));
}

/** The new poster's file, from the model's answer; null when the answer holds no sections. */
export function posterFile(
  answer: string,
  paper: Paper,
  paperPath: string,
  source: Page,
  options: PosterOptions,
): { file: string; sections: number } | null {
  const reply = jsonIn(answer) as PosterReply | null;
  if (!reply || !Array.isArray(reply.sections)) return null;
  const used = new Set<string>();
  const sections: string[] = [];
  const sources: Array<[string, string]> = [];
  for (const raw of reply.sections) {
    if (!raw || typeof raw !== "object") continue;
    const heading = text(raw.heading);
    const body = text(raw.body);
    const figure = pieceOf(paper, options.use, used, raw.figure);
    const table = pieceOf(paper, options.use, used, raw.table);
    const parts = [heading && `## ${heading}`, body, figure, table].filter(Boolean);
    if (!parts.length) continue;
    sections.push(parts.join("\n\n"));
    const from = sectionOf(paper, raw.from);
    if (heading && from) sources.push([heading, from]);
  }
  if (!sections.length) return null;
  const settings: PosterSettings = {
    ...DEFAULT_POSTER,
    size: options.size,
    landscape: options.landscape,
    authors:
      readProperty(source.properties, "authors") ||
      readProperty(source.properties, "author"),
    affiliation: readProperty(source.properties, "affiliation"),
  };
  let properties = writePosterSettings("type: poster", settings);
  properties = setProperty(properties, "draft", paperPath);
  if (sources.length) {
    properties += `\ndraft-sources:\n${sources
      .map(([heading, from]) => `  ${JSON.stringify(heading)}: ${JSON.stringify(from)}`)
      .join("\n")}`;
  }
  const page: Page = {
    title: text(reply.title) || source.title,
    properties,
    markdown: writeColumns(intoColumns(sections, options.columns)),
  };
  return { file: writePage(page), sections: sections.length };
}

// ---------- A draft in the project ----------

/** A draft's paper, or null when the page isn't a draft (any more). */
export const draftOf = (properties: string): string | null =>
  readProperty(properties, "draft") || null;

/** A drafted poster's sections and the paper's sections they came from. */
export function draftSources(properties: string): Map<string, string> {
  const found = new Map<string, string>();
  const all = properties.split("\n");
  const at = all.findIndex((line) => /^draft-sources:\s*$/.test(line));
  if (at < 0) return found;
  const unquote = (value: string) => {
    const raw = value.trim();
    if (!raw.startsWith('"')) return raw;
    try {
      return String(JSON.parse(raw));
    } catch {
      return raw.replace(/^"|"$/g, "");
    }
  };
  for (const line of all.slice(at + 1)) {
    if (!/^\s+\S/.test(line)) break;
    const match = /^\s+("(?:[^"\\]|\\.)*"|[^:]+):\s*(.*)$/.exec(line);
    if (match) found.set(unquote(match[1]), unquote(match[2]));
  }
  return found;
}

/** The page as the author keeps it: no more marks of where it came from. */
export function keepDraft(source: string): string {
  const page = readPage(source);
  const all = page.properties.split("\n");
  const kept: string[] = [];
  let inSources = false;
  for (const line of all) {
    if (/^draft-sources:\s*$/.test(line)) {
      inSources = true;
      continue;
    }
    if (inSources && /^\s+\S/.test(line)) continue;
    inSources = false;
    if (/^draft:/.test(line)) continue;
    kept.push(line);
  }
  const properties = kept.join("\n");
  const presentation = /^type:\s*presentation\s*$/m.test(properties);
  const markdown = presentation
    ? writeDeck(readDeck(page.markdown).map((slide) => ({ ...slide, from: undefined })))
    : page.markdown;
  return writePage({ ...page, properties, markdown });
}
