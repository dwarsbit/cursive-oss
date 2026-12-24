import { strToU8, zlibSync } from "fflate";
import {
  arrowHead,
  round,
  setText,
  type Mark,
  type Picture,
  type Point,
} from "./picture.js";

/**
 * A picture as a PDF of its own size, with lines and text that stay sharp in a paper. It uses the
 * fonts every PDF reader has: Times and, for the signs of logic, Symbol.
 */
export function toPdf(picture: Picture): Uint8Array {
  const { box, marks } = picture;
  // PDF counts from the bottom left, up.
  const at = ({ x, y }: Point) =>
    `${round(x - box.x)} ${round(box.y + box.height - y)}`;
  const out: string[] = ["0 J 1 j"];
  for (const mark of marks) out.push(...drawn(mark, picture, at));

  const content = zlibSync(strToU8(out.join("\n")));
  const font = (name: string, encoding = " /Encoding /WinAnsiEncoding") =>
    `<< /Type /Font /Subtype /Type1 /BaseFont /${name}${encoding} >>`;
  const objects: Array<string | [string, Uint8Array]> = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${round(box.width)} ${round(box.height)}] /Contents 4 0 R /Resources << /Font << /I 5 0 R /T 6 0 R /B 7 0 R /S 8 0 R >> >> >>`,
    [`<< /Length ${content.length} /Filter /FlateDecode >>`, content],
    font("Times-Italic"),
    font("Times-Roman"),
    font("Times-Bold"),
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

const QUIET = 0.42;

function* drawn(
  mark: Mark,
  { face }: Picture,
  at: (point: Point) => string,
): Generator<string> {
  if (mark.is === "band") {
    const { x, y, width, height } = mark.box;
    yield `${mark.kind === "main" ? "0.95" : "0.88"} g ${at({ x, y: y + height })} ${round(width)} ${round(height)} re f`;
  } else if (mark.is === "circle") {
    const { at: middle, radius: r } = mark;
    const p = (x: number, y: number) =>
      at({ x: middle.x + x * r, y: middle.y + y * r });
    const k = 0.5523;
    yield `0 G 1 g 1.4 w ${p(1, 0)} m ${p(1, k)} ${p(k, 1)} ${p(0, 1)} c ${p(-k, 1)} ${p(-1, k)} ${p(-1, 0)} c ${p(-1, -k)} ${p(-k, -1)} ${p(0, -1)} c ${p(k, -1)} ${p(1, -k)} ${p(1, 0)} c h B`;
  } else if (mark.is === "line") {
    const { from, to, by } = mark;
    const way = by
      ? `${at(mix(from, by))} ${at(mix(to, by))} ${at(to)} c`
      : `${at(to)} l`;
    yield `${mark.quiet ? 0.7 : 0} G ${mark.width} w ${at(from)} m ${way} S`;
    if (mark.arrow) {
      const head = arrowHead(to, by ?? from);
      yield `0 g ${at(head[0])} m ${at(head[1])} l ${at(head[2])} l h f`;
    }
  } else {
    const gray = mark.quiet ? QUIET : 0;
    for (const glyph of setText(mark, face).glyphs) {
      const symbol = SYMBOL[glyph.char];
      const code = symbol ?? CODES[glyph.char] ?? glyph.char.codePointAt(0)!;
      const known = code < 0x7f || (code > 0x7f && code < 0x100);
      // Outside what the fonts have, a question mark, as an old printer would.
      const hex = (known ? code : 63).toString(16).padStart(2, "0");
      const font = symbol ? "S" : glyph.italic ? "I" : mark.bold ? "B" : "T";
      const size = round(glyph.size);
      // Symbol has ⊥ but no ⊤, which is the same upside down.
      const place =
        glyph.char === "⊤"
          ? `1 0 0 -1 ${at({ x: glyph.at.x, y: glyph.at.y - glyph.size * 0.674 })} Tm`
          : `${at(glyph.at)} Td`;
      yield `BT ${gray} g /${font} ${size} Tf ${place} <${hex}> Tj ET`;
    }
  }
}

/** A curve with one control point as one with two. */
const mix = (end: Point, control: Point): Point => ({
  x: end.x + ((control.x - end.x) * 2) / 3,
  y: end.y + ((control.y - end.y) * 2) / 3,
});

/** The Symbol font's codes. */
const SYMBOL: Record<string, number> = {
  "¬": 0xd8,
  "∧": 0xd9,
  "∨": 0xda,
  "→": 0xae,
  "↔": 0xab,
  "⊥": 0x5e,
  "⊤": 0x5e,
  "∀": 0x22,
  "∃": 0x24,
  "≡": 0xba,
  "⊃": 0xc9,
  "~": 0x7e,
  "∴": 0x5c,
};

/** Where WinAnsi differs from Unicode. */
const CODES: Record<string, number> = {
  "–": 0x96,
  "—": 0x97,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "…": 0x85,
  "€": 0x80,
};
