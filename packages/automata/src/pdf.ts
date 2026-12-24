import { strToU8, zlibSync } from "fflate";
import { round, type Point } from "./geometry.js";
import { arrowHead, beforeEnd, type Mark, type Picture } from "./picture.js";

/**
 * A picture as a PDF of its own size, with lines and text that stay sharp in a paper. It uses the
 * fonts every PDF reader has: Helvetica, Courier and, for Greek letters and arrows, Symbol.
 */
export function toPdf({ box, marks }: Picture): Uint8Array {
  // PDF counts from the bottom left, up.
  const at = ({ x, y }: Point) =>
    `${round(x - box.x)} ${round(box.y + box.height - y)}`;
  const line = (mark: Extract<Mark, { is: "line" }>) => {
    let from = mark.from;
    return `${at(from)} m ${mark.parts
      .map((points) => {
        const end = points.at(-1)!;
        const drawn =
          points.length === 1
            ? `${at(end)} l`
            : points.length === 3
              ? `${points.map(at).join(" ")} c`
              : `${at(mix(from, points[0]))} ${at(mix(end, points[0]))} ${at(end)} c`;
        from = end;
        return drawn;
      })
      .join(" ")}`;
  };
  const out: string[] = ["1 J 1 j"];
  for (const mark of marks) {
    if (mark.is === "circle") {
      const { at: middle, radius: r } = mark;
      const p = (x: number, y: number) =>
        at({ x: middle.x + x * r, y: middle.y + y * r });
      const k = 0.5523;
      out.push(
        `0 G 1 g ${mark.width} w ${p(1, 0)} m ${p(1, k)} ${p(k, 1)} ${p(0, 1)} c ${p(-k, 1)} ${p(-1, k)} ${p(-1, 0)} c ${p(-1, -k)} ${p(-k, -1)} ${p(0, -1)} c ${p(k, -1)} ${p(1, -k)} ${p(1, 0)} c h B`,
      );
    } else if (mark.is === "line") {
      const gray = round(1 - (mark.ink ?? 1));
      if (mark.filled) out.push(`${gray} g ${line(mark)} h f`);
      else out.push(`${gray} G ${round(mark.width)} w ${line(mark)} S`);
      if (mark.arrow) {
        const head = arrowHead(mark.parts.at(-1)!.at(-1)!, beforeEnd(mark));
        out.push(`${gray} g ${at(head[0])} m ${at(head[1])} l ${at(head[2])} l h f`);
      }
    } else out.push(...text(mark, at));
  }

  const content = zlibSync(strToU8(out.join("\n")));
  const font = (name: string, encoding: string) =>
    `<< /Type /Font /Subtype /Type1 /BaseFont /${name}${encoding} >>`;
  const win = " /Encoding /WinAnsiEncoding";
  const objects: Array<string | [string, Uint8Array]> = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${round(box.width)} ${round(box.height)}] /Contents 4 0 R /Resources << /Font << /H 5 0 R /C 6 0 R /S 7 0 R >> >> >>`,
    [`<< /Length ${content.length} /Filter /FlateDecode >>`, content],
    font("Helvetica", win),
    font("Courier", win),
    font("Symbol", ""),
  ];

  const chunks: Uint8Array[] = [];
  let size = 0;
  const write = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? strToU8(part, true) : part;
    chunks.push(bytes);
    size += bytes.length;
  };
  write("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  const places = objects.map((object, i) => {
    const place = size;
    write(`${i + 1} 0 obj\n`);
    if (typeof object === "string") write(object);
    else {
      write(`${object[0]}\nstream\n`);
      write(object[1]);
      write("\nendstream");
    }
    write("\nendobj\n");
    return place;
  });
  const table = size;
  write(
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${places.map((place) => `${String(place).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`,
  );
  const file = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    file.set(chunk, offset);
    offset += chunk.length;
  }
  return file;
}

/** A curve with one control point as one with two. */
const mix = (end: Point, control: Point): Point => ({
  x: end.x + ((control.x - end.x) * 2) / 3,
  y: end.y + ((control.y - end.y) * 2) / 3,
});

/** The Symbol font's codes for what an automaton, a grammar or an expression can show. */
const GREEK = "αβχδεφγηιϕκλμνοπθρστυϖωξψζ";
const GREEK_CODES = "abcdefghijklmnopqrstuvwxyz";
const CAPITALS = "ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ";
const SYMBOL: Record<string, number> = {
  "→": 0xae,
  "∪": 0xc8,
  "∅": 0xc6,
  "∈": 0xce,
  "∞": 0xa5,
  "≤": 0xa3,
  "≥": 0xb3,
  "≠": 0xb9,
};
[...GREEK].forEach((c, i) => (SYMBOL[c] = GREEK_CODES.charCodeAt(i)));
[...CAPITALS].forEach((c, i) => (SYMBOL[c] = 65 + i));

/** Helvetica's widths from the space on, in thousandths of its size. */
const HELVETICA =
  "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584"
    .split(" ")
    .map(Number);

function* text(
  mark: Extract<Mark, { is: "text" }>,
  at: (point: Point) => string,
): Generator<string> {
  const width = (c: string) => {
    if (mark.mono || c === "□") return 0.6;
    if (SYMBOL[c] !== undefined) return 0.6;
    return (HELVETICA[c.charCodeAt(0) - 32] ?? 556) / 1000;
  };
  const chars = [...mark.text];
  let x = mark.at.x - (chars.reduce((sum, c) => sum + width(c), 0) * mark.size) / 2;
  const y = mark.at.y + mark.size * 0.35;
  const gray = mark.quiet ? 0.42 : 0;
  for (const c of chars) {
    const own = width(c) * mark.size;
    if (c === "□") {
      // No font has the blank: a small square.
      const s = mark.size * 0.44;
      yield `${gray} G 0.8 w ${at({ x: x + (own - s) / 2, y })} ${round(s)} ${round(s)} re S`;
    } else if (c !== " ") {
      const symbol = SYMBOL[c];
      const code = symbol ?? c.codePointAt(0)!;
      // Outside what the fonts have, a question mark, as an old printer would.
      const shown =
        symbol !== undefined || code < 0x7f || (code > 0xa0 && code < 0x100);
      const hex = (shown ? code : 63).toString(16).padStart(2, "0");
      const font = symbol !== undefined ? "S" : mark.mono ? "C" : "H";
      // Symbol's arrow is wider than the letters around it.
      const narrow = c === "→" ? " 61 Tz" : " 100 Tz";
      yield `BT ${gray} g /${font} ${round(mark.size)} Tf${narrow} ${at({ x, y })} Td <${hex}> Tj ET`;
    }
    x += own;
  }
}
