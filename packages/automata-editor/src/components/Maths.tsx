import {
  asExpression,
  asSide,
  asWord,
  nameMath,
  said,
  symbolMath,
  type Piece,
} from "../lib/math";

const TAGS = {
  letter: "i",
  low: "sub",
  high: "sup",
  word: "b",
  quiet: "small",
} as const;

/** Math type in a line of text. */
export function Maths({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <span className="math is-set">
      {pieces.map(({ text, look }, i) => {
        if (!look) return text;
        const Tag = TAGS[look];
        return <Tag key={i}>{text}</Tag>;
      })}
    </span>
  );
}

/** A sentence with states, words and rules in it, which are set in math type. */
export function Said({ children }: { children: string }) {
  return said(children).map((part, i) =>
    typeof part === "string" ? part : <Maths key={i} pieces={part} />,
  );
}

/** A state, or several in a set. */
export const Name = ({ children }: { children: string }) => (
  <Maths pieces={nameMath(children)} />
);
export const Sym = ({ children }: { children: string }) => (
  <Maths pieces={symbolMath(children)} />
);
export const Word = ({ children }: { children: string }) => (
  <Said>{asWord(children)}</Said>
);
export const Expression = ({ children }: { children: string }) => (
  <Said>{asExpression(children)}</Said>
);
export const Side = ({ children, spaced }: { children: string; spaced: boolean }) => (
  <Said>{asSide(spaced)(children)}</Said>
);

/** How far a low or a high piece moves, and how small it is, for the size around it. */
const LOW = 0.2;
const HIGH = -0.36;
const SMALL = 0.7;

/** Math type in a drawing, with its middle at a point. */
export function SvgMath({
  pieces,
  x,
  y,
  size,
  className,
}: {
  pieces: readonly Piece[];
  x: number;
  y: number;
  size: number;
  className?: string;
}) {
  const shift = ({ look }: Piece) =>
    look === "low" ? LOW : look === "high" ? HIGH : 0;
  return (
    <text
      className={`svg-math ${className ?? ""}`}
      x={x}
      y={y + size * 0.27}
      fontSize={size}
    >
      {pieces.map((piece, i) => {
        const before = i ? shift(pieces[i - 1]) : 0;
        const own = shift(piece);
        return (
          <tspan
            key={i}
            data-look={piece.look}
            dy={own === before ? undefined : (own - before) * size}
            fontSize={own ? size * SMALL : undefined}
          >
            {piece.text}
          </tspan>
        );
      })}
    </text>
  );
}
