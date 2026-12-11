import type { ChatMessage, SendTurn } from "@scholarkit/assistant";
import {
  cellText,
  fieldName,
  valueFromAnswer,
  type CellValue,
  type Entry,
  type Field,
} from "@scholarkit/editor/lib/database";
import { readPage } from "@scholarkit/editor/lib/page-file";

/**
 * Fill column: the assistant reads one entry's page and answers with its
 * value of a property, such as a paper's sample from its abstract and the
 * notes on it. One short model call per entry, without tools; the answer
 * is read for the property's kind, and the user accepts or rejects it.
 */

/** The most of a page the model reads: the start, where the abstract and notes usually are. */
const MAX_PAGE = 12_000;

/** What the answer must look like, for the property's kind. */
function answerRule(field: Field): string {
  const options = (field.options ?? []).map((option) => option.name);
  switch (field.kind) {
    case "number":
      return "Answer with one number, in digits.";
    case "date":
      return "Answer with one date, written as YYYY-MM-DD.";
    case "checkbox":
      return "Answer yes or no.";
    case "select":
    case "status":
      return options.length
        ? `Answer with exactly one of these options, written as here: ${options.join("; ")}.`
        : "Answer with a short label of one to three words.";
    case "tags":
      return options.length
        ? `Answer with one or more tags, separated by commas. Use these where they fit: ${options.join("; ")}. Add a new short tag only when none fits.`
        : "Answer with one to three short tags, separated by commas.";
    case "link":
      return "Answer with one web address, starting with https://.";
    default:
      return "Answer in a few words, at most one short sentence.";
  }
}

/** The messages for one entry. */
export function fillMessages(
  field: Field,
  ask: string,
  entry: Entry,
  source: string,
): ChatMessage[] {
  const page = readPage(source).markdown.trim();
  const others = Object.entries(entry.values)
    .filter(([key, value]) => key !== field.key && key !== "title" && cellText(value))
    .map(([key, value]) => `${key}: ${cellText(value)}`);
  const system = `You fill in one property of an entry in a research database in Cursive. Each entry is a page of the user's project: a paper with its reference and notes, a chapter, a term, a session. Read the entry's page and answer with the property's value only: no quotes, no explanation, no full stop at the end. Take the value from the page; never guess. If the page doesn't say, answer exactly: UNKNOWN
${answerRule(field)}
Write in the language of the page.`;
  const user = [
    `Property: ${fieldName(field)}`,
    `What to fill in: ${ask || fieldName(field)}`,
    "",
    `Entry: ${entry.title || "Untitled"}`,
    ...(others.length ? ["Its other properties:", ...others] : []),
    "",
    "The entry's page:",
    page ? page.slice(0, MAX_PAGE) : "(empty)",
  ].join("\n");
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

/** Asks the model for one entry's value; null when the page doesn't say or the answer doesn't fit. */
export async function fillValue(
  send: SendTurn,
  field: Field,
  ask: string,
  entry: Entry,
  source: string,
  signal: AbortSignal,
): Promise<CellValue> {
  // A short, simple job: our server answers it with its small model.
  const reply = await send(
    fillMessages(field, ask, entry, source),
    [],
    () => {},
    signal,
    { small: true },
  );
  return valueFromAnswer(field, reply.content ?? "");
}
