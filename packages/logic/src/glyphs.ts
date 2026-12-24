/** Which fonts a picture is set in: the ones on any computer, or KaTeX's when they come along. */
export type Face = "times" | "katex";

/** How a text is set: a formula, with its letters in italics, or words such as a rule's name. */
export type Style = "math" | "words";

export interface Glyph {
  char: string;
  /** From the left of the text, in its size. */
  x: number;
  width: number;
  /** Below the line, for a number at a letter. */
  low: boolean;
  italic: boolean;
}

const widths = (text: string): Record<string, number> =>
  Object.fromEntries(
    text.split(" ").map((own) => {
      const [char] = [...own];
      return [char, Number(own.slice(char.length)) / 1000];
    }),
  );

const ITALIC: Record<Face, Record<string, number>> = {
  times: widths(
    "A611 B611 C667 D722 E611 F611 G722 H722 I333 J444 K667 L556 M833 N667 O722 P611 Q722 R611 S500 T556 U722 V611 W833 X611 Y556 Z556 a500 b500 c444 d500 e444 f278 g500 h500 i278 j278 k444 l278 m722 n500 o500 p500 q500 r389 s389 t278 u500 v444 w667 x444 y444 z389",
  ),
  katex: widths(
    "A750 B759 C715 D828 E738 F643 G786 H831 I440 J555 K849 L681 M970 N803 O763 P642 Q791 R759 S613 T584 U683 V583 W944 X828 Y581 Z683 a529 b429 c433 d520 e466 f490 g477 h576 i345 j412 k521 l298 m878 n600 o485 p503 q446 r451 s469 t361 u572 v485 w716 x572 y490 z465",
  ),
};

const UPRIGHT: Record<Face, Record<string, number>> = {
  times: widths(
    "0500 1500 2500 3500 4500 5500 6500 7500 8500 9500 !333 #500 $500 %833 &778 '180 (333 )333 *500 +564 ,250 -333 .250 /278 :278 ;278 <564 =564 >564 ?444 @921 A722 B667 C667 D722 E611 F556 G722 H722 I333 J389 K722 L611 M889 N722 O722 P556 Q722 R667 S556 T611 U722 V722 W944 X722 Y722 Z611 [333 ]333 _500 a444 b500 c444 d500 e444 f333 g500 h500 i278 j278 k500 l278 m778 n500 o500 p500 q500 r333 s389 t278 u500 v500 w722 x500 y500 z444 {480 |200 }480 ~541 –500 ¬713 ∧603 ∨603 →987 ↔1042 ⊥658 ⊤658 ∀713 ∃549 ≡549 ⊃713 ∴863",
  ),
  katex: widths(
    "0500 1500 2500 3500 4500 5500 6500 7500 8500 9500 !278 #833 $500 %833 &778 '278 (389 )389 *500 +778 ,278 -333 .278 /500 :278 ;278 <778 =778 >778 ?472 @778 A750 B708 C722 D764 E681 F653 G785 H750 I361 J514 K778 L625 M917 N750 O778 P681 Q778 R736 S556 T722 U750 V750 W1028 X750 Y750 Z611 [278 ]278 _500 a500 b556 c444 d556 e444 f306 g500 h556 i278 j306 k528 l278 m833 n556 o500 p556 q528 r392 s394 t389 u556 v528 w722 x528 y528 z444 {500 |278 }500 ~500 –500 ¬667 ∧667 ∨667 →1000 ↔1000 ⊥778 ⊤778 ∀556 ∃556 ≡778 ⊃778 ∴667",
  ),
};

const SMALL = "₀₁₂₃₄₅₆₇₈₉";
/** The size of a number at a letter, next to the letter. */
export const LOW = 0.7;

/** Where each character of a text goes, all in its size. */
export function glyphsOf(
  text: string,
  style: Style,
  face: Face,
): { glyphs: Glyph[]; width: number } {
  let x = 0;
  const glyphs: Glyph[] = [];
  for (const char of text) {
    const digit = SMALL.indexOf(char);
    const low = digit >= 0;
    const own = low ? `${digit}` : char;
    const italic = style === "math" && own in ITALIC[face];
    const full = char === " " ? 0.28 : ((italic ? ITALIC : UPRIGHT)[face][own] ?? 0.56);
    const width = low ? full * LOW : full;
    if (char !== " ") glyphs.push({ char: own, x, width, low, italic });
    x += width;
    // A little air where a formula has commas.
    if (style === "math" && char === ",") x += 0.12;
  }
  return { glyphs, width: x };
}

export const widthOf = (text: string, style: Style, face: Face): number =>
  glyphsOf(text, style, face).width;
