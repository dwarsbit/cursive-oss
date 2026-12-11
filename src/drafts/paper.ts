/**
 * A paper as a draft needs it: its sections, figures and tables, and its
 * text with each figure and table marked by a short id, F1 or T1, that
 * the model names to use one. The draft then puts in the paper's own
 * Markdown for it, so a figure keeps its file and a table its numbers.
 */

export interface PaperFigure {
  /** F1, F2, …: what the model calls it. */
  id: string;
  /** Figure 1, Figure 2, … in the order the paper has them. */
  label: string;
  caption: string;
  /** The image's file or address. */
  file: string;
  /** The figure's own Markdown, one line. */
  markdown: string;
  /** The section it is in; "" before the first heading. */
  section: string;
}

export interface PaperTable {
  /** T1, T2, … */
  id: string;
  label: string;
  caption: string;
  /** The table's own Markdown, with its caption line when it has one. */
  markdown: string;
  section: string;
}

export interface Paper {
  /** The headings, as written, in order. */
  sections: string[];
  figures: PaperFigure[];
  tables: PaperTable[];
  /** The text for the model: figures and tables marked with their ids. */
  text: string;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const IMAGE = /^\s*!\[([^\]]*)\]\(<?([^)>\s]+)>?(?:\s+"[^"]*")?\)\s*(\{[^}]*\})?\s*$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const CAPTION = /^\s*:\s+(.*?)\s*(\{#tbl-[\w-]+\})?\s*$/;

/** Text without Markdown's marks, for a caption or a heading. */
const plain = (text: string) =>
  text
    .replace(/\{#[\w-]+\}/g, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*+|~~|==|`+/g, "")
    .trim();

/** Reads a paper's Markdown body. */
export function readPaper(markdown: string): Paper {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const sections: string[] = [];
  const figures: PaperFigure[] = [];
  const tables: PaperTable[] = [];
  const out: string[] = [];
  let section = "";
  let fence: string | null = null;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const opens = FENCE.exec(line);
    if (fence) {
      out.push(line);
      if (opens && opens[1][0] === fence[0] && line.trim().startsWith(fence))
        fence = null;
      continue;
    }
    if (opens) {
      fence = opens[1];
      out.push(line);
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      section = plain(heading[2]);
      if (section) sections.push(section);
      out.push(line);
      continue;
    }
    const image = IMAGE.exec(line);
    if (image) {
      const number = figures.length + 1;
      const figure: PaperFigure = {
        id: `F${number}`,
        label: `Figure ${number}`,
        caption: plain(image[1]),
        file: image[2],
        markdown: line.trim(),
        section,
      };
      figures.push(figure);
      out.push(`[${figure.id}: ${figure.caption || figure.file}]`);
      continue;
    }
    if (TABLE_ROW.test(line)) {
      // The table's rows, with a caption line just before or after it.
      let end = index;
      while (end + 1 < lines.length && TABLE_ROW.test(lines[end + 1])) end++;
      const rows = lines.slice(index, end + 1);
      const at = (n: number) => (n >= 0 && n < lines.length ? lines[n] : "");
      // After: on the next line, or after one blank line.
      const afterAt = CAPTION.test(at(end + 1))
        ? end + 1
        : at(end + 1).trim() === "" && CAPTION.test(at(end + 2))
          ? end + 2
          : -1;
      // Before: the line written just before, maybe with a blank line between.
      let beforeOut = -1;
      if (afterAt < 0) {
        const last = out.length - 1;
        if (CAPTION.test(out[last] ?? "")) beforeOut = last;
        else if ((out[last] ?? "").trim() === "" && CAPTION.test(out[last - 1] ?? ""))
          beforeOut = last - 1;
      }
      const captionLine =
        afterAt >= 0 ? at(afterAt) : beforeOut >= 0 ? out[beforeOut] : "";
      const caption = captionLine ? plain(CAPTION.exec(captionLine)![1]) : "";
      const number = tables.length + 1;
      const table: PaperTable = {
        id: `T${number}`,
        label: `Table ${number}`,
        caption,
        markdown: [
          ...(beforeOut >= 0 ? [captionLine.trim(), ""] : []),
          ...rows,
          ...(afterAt >= 0 ? ["", captionLine.trim()] : []),
        ].join("\n"),
        section,
      };
      tables.push(table);
      if (beforeOut >= 0) out.splice(beforeOut);
      out.push(`[${table.id}${caption ? `: ${caption}` : ""}]`, ...rows);
      index = afterAt >= 0 ? afterAt : end;
      continue;
    }
    out.push(line);
  }
  return { sections, figures, tables, text: out.join("\n").trim() };
}

/**
 * The numbers in a draft that the paper doesn't have, as written in the
 * draft: a number the model changed or made up. Small whole numbers
 * (up to 10) are left out: they count slides, steps and the like.
 */
export function numbersNotIn(draft: string, paper: string): string[] {
  const numbersOf = (text: string) =>
    [...text.matchAll(/(?<![\w.,])\d+(?:[.,]\d+)*/g)].map((match) => match[0]);
  // Leave out what isn't the draft's text: settings, citations, files, cross-references.
  const text = draft
    .replace(/^ {0,3}(`{3,})slide[\s\S]*?^ {0,3}\1\s*$/gm, "")
    .replace(/\[@[^\]]*\]|@[\w:-]+/g, "")
    .replace(/!?\[[^\]]*\]\([^)]*\)|\{#[\w-]+\}/g, "")
    .replace(/^ {0,3}\|?\s*:?-{3,}.*$/gm, "");
  const known = new Set(
    numbersOf(paper).flatMap((number) => [
      number,
      number.replace(/,/g, "."),
      number.replace(/\./g, ","),
    ]),
  );
  const missing: string[] = [];
  for (const number of numbersOf(text)) {
    if (/^\d+$/.test(number) && Number(number) <= 10) continue;
    if (known.has(number) || known.has(number.replace(/,/g, "."))) continue;
    if (!missing.includes(number)) missing.push(number);
  }
  return missing;
}
