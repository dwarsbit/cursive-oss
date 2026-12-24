/**
 * Formulas of propositional and first-order logic: what someone typed, read into a tree.
 *
 * Capitals are sentences and predicates; a to r are names and s to z variables, as in most
 * textbooks. A lowercase letter on its own, such as p, is a sentence too.
 */

export type Connective = "and" | "or" | "if" | "iff";

export type Formula =
  | { is: "bottom" }
  | { is: "atom"; name: string; terms: string[] }
  | { is: "equal"; left: string; right: string }
  | { is: "not"; of: Formula }
  | { is: Connective; left: Formula; right: Formula }
  | { is: "all" | "some"; variable: string; of: Formula };

export type Binary = Extract<Formula, { is: Connective }>;
export type Quantified = Extract<Formula, { is: "all" | "some" }>;

export const SIGNS = {
  not: "¬",
  and: "∧",
  or: "∨",
  if: "→",
  iff: "↔",
  bottom: "⊥",
  all: "∀",
  some: "∃",
} as const;

/** Why a text isn't a formula. */
export type Trouble =
  | { why: "empty" }
  /** A character that means nothing here. */
  | { why: "symbol"; text: string }
  /** A bracket without its other half. */
  | { why: "open" }
  | { why: "close" }
  /** P ∧ Q ∨ R: brackets have to say which goes first. */
  | { why: "mixed"; first: string; second: string }
  /** Nothing where a formula has to be, after or before a sign. */
  | { why: "missing"; after: string }
  | { why: "before"; sign: string }
  /** Two formulas without a sign between them. */
  | { why: "extra"; text: string }
  /** ∀ without a variable, or with a name. */
  | { why: "variable"; sign: string; found: string }
  /** A variable no quantifier binds. */
  | { why: "free"; variable: string };

export class FormulaError extends Error {
  constructor(
    readonly trouble: Trouble,
    /** Where in the text. */
    readonly at: number,
  ) {
    super(trouble.why);
  }
}

/** A sign or letter of a formula in the order it is written, with what it stands for. */
export interface Piece {
  text: string;
  /** The part of the formula this is the main sign of; null for a bracket. */
  node: Formula | null;
}

export interface Reading {
  formula: Formula;
  pieces: Piece[];
}

type Kind =
  | keyof typeof SIGNS
  | "equal"
  | "unequal"
  | "open"
  | "close"
  | "comma"
  | "upper"
  | "lower";

interface Token {
  kind: Kind;
  text: string;
  at: number;
  end: number;
}

const TOKENS: Array<[Kind, RegExp]> = [
  ["iff", /<-+>|<=+>|<>|[↔≡⇔⟷]|\\(?:leftrightarrow|equiv|iff)\b/iy],
  ["if", /[-=]+>|[→⊃⇒⟶>]|\\(?:to|rightarrow|supset|implies)\b/iy],
  ["unequal", /!=|≠|\\neq?\b(?!g)/y],
  ["bottom", /_\|_|[⊥#]|XX|\\bot\b/y],
  ["not", /[¬~!∼−–-]|\\(?:neg|lnot|sim)\b/y],
  ["and", /&&?|\/\\|[∧^·•.*]|\\(?:land|wedge|cdot)\b/y],
  ["or", /\|\|?|\\\/|∨|\\(?:lor|vee)\b/y],
  ["all", /∀|\\forall\b/y],
  ["some", /∃|\\exists\b/y],
  ["equal", /=/y],
  ["open", /[([{]/y],
  ["close", /[)\]}]/y],
  ["comma", /,/y],
  ["upper", /[A-Z][0-9₀-₉]*/y],
  ["lower", /[a-z][0-9₀-₉]*/y],
];

/** Signs as words, which only count when they stand on their own. */
const WORDS: Record<string, Kind> = {
  and: "and",
  or: "or",
  not: "not",
  implies: "if",
  iff: "iff",
  forall: "all",
  exists: "some",
  bot: "bottom",
};
const WORD = new RegExp(`(?:${Object.keys(WORDS).join("|")})(?![a-zA-Z])`, "y");

const SMALL = "₀₁₂₃₄₅₆₇₈₉";
const letter = (text: string) => text.replace(/[0-9]/g, (digit) => SMALL[+digit]);

function scan(text: string): Token[] {
  const found: Token[] = [];
  let at = 0;
  next: while (at < text.length) {
    if (/\s/.test(text[at])) {
      at++;
      continue;
    }
    WORD.lastIndex = at;
    const word = /[a-zA-Z]/.test(text[at - 1] ?? "") ? null : WORD.exec(text);
    if (word) {
      const kind = WORDS[word[0]];
      const own = kind in SIGNS ? SIGNS[kind as keyof typeof SIGNS] : word[0];
      found.push({ kind, text: own, at, end: at + word[0].length });
      at += word[0].length;
      continue;
    }
    for (const [kind, pattern] of TOKENS) {
      pattern.lastIndex = at;
      const match = pattern.exec(text);
      if (!match) continue;
      const end = at + match[0].length;
      const own =
        kind === "upper" || kind === "lower"
          ? letter(match[0])
          : kind in SIGNS
            ? SIGNS[kind as keyof typeof SIGNS]
            : match[0];
      found.push({ kind, text: own, at, end });
      at = end;
      continue next;
    }
    throw new FormulaError({ why: "symbol", text: [...text.slice(at)][0] }, at);
  }
  return found;
}

const isVariable = (text: string) => /^[s-z]/.test(text);

/** Reads a formula, with its pieces; throws a FormulaError when it isn't one. */
export function readFormula(text: string): Reading {
  const tokens = scan(text);
  if (!tokens.length) throw new FormulaError({ why: "empty" }, 0);
  const pieces: Piece[] = [];
  let i = 0;

  const fail = (trouble: Trouble, at = tokens[i]?.at ?? text.length): never => {
    throw new FormulaError(trouble, at);
  };
  const starts = (token: Token | undefined) =>
    token !== undefined &&
    !["close", "comma", "and", "or", "if", "iff", "equal", "unequal"].includes(
      token.kind,
    );
  /** A lone v after a formula is the sign for "or". */
  const isOr = (token: Token | undefined, after: Token | undefined) =>
    token?.text === "v" && token.kind === "lower" && after?.kind !== "lower"
      ? starts(after)
      : false;
  const connective = (): Connective | null => {
    const kind = tokens[i]?.kind;
    if (kind === "and" || kind === "or" || kind === "if" || kind === "iff") return kind;
    return tokens[i]?.text === "v" ? "or" : null;
  };

  const terms = (): string[] => {
    const before = tokens[i - 1];
    if (
      tokens[i]?.kind === "open" &&
      tokens[i + 1]?.kind === "lower" &&
      (tokens[i + 2]?.kind === "comma" || tokens[i + 2]?.kind === "close")
    ) {
      const found: string[] = [];
      do {
        i++;
        const term = tokens[i];
        if (term?.kind !== "lower") return fail({ why: "missing", after: "," });
        found.push(term.text);
        i++;
      } while (tokens[i]?.kind === "comma");
      if (tokens[i]?.kind !== "close") fail({ why: "open" });
      i++;
      return found;
    }
    const found: string[] = [];
    let end = before.end;
    while (tokens[i]?.kind === "lower" && tokens[i].at === end) {
      if (isOr(tokens[i], tokens[i + 1])) break;
      found.push(tokens[i].text);
      end = tokens[i].end;
      i++;
    }
    return found;
  };

  const single = (after: string | null): Formula => {
    const token = tokens[i];
    if (!token)
      return fail(after === null ? { why: "empty" } : { why: "missing", after });
    const piece: Piece = { text: token.text, node: null };
    switch (token.kind) {
      case "bottom": {
        i++;
        const node: Formula = { is: "bottom" };
        pieces.push({ ...piece, node });
        return node;
      }
      case "not": {
        i++;
        pieces.push(piece);
        const node: Formula = { is: "not", of: single(token.text) };
        piece.node = node;
        return node;
      }
      case "all":
      case "some": {
        i++;
        const variable = tokens[i];
        if (variable?.kind !== "lower" || !isVariable(variable.text))
          return fail({
            why: "variable",
            sign: token.text,
            found: variable?.text ?? "",
          });
        i++;
        piece.text += variable.text;
        pieces.push(piece);
        const of = single(piece.text);
        const node: Formula = { is: token.kind, variable: variable.text, of };
        piece.node = node;
        return node;
      }
      case "open": {
        // (∀x) is the older way to write ∀x.
        const [sign, variable, shut] = tokens.slice(i + 1, i + 4);
        if (
          (sign?.kind === "all" || sign?.kind === "some") &&
          variable?.kind === "lower" &&
          shut?.kind === "close"
        ) {
          tokens.splice(i, 4, sign, variable);
          return single(after);
        }
        i++;
        pieces.push({ text: "(", node: null });
        const inner = whole("(");
        if (tokens[i]?.kind !== "close") fail({ why: "open" }, token.at);
        i++;
        pieces.push({ text: ")", node: null });
        return inner;
      }
      case "upper": {
        i++;
        const own = terms();
        const node: Formula = { is: "atom", name: token.text, terms: own };
        pieces.push({ text: own.length ? `${token.text}(${own})` : token.text, node });
        return node;
      }
      case "lower": {
        i++;
        const sign = tokens[i]?.kind;
        if (sign !== "equal" && sign !== "unequal") {
          if (isVariable(token.text) && tokens.some(({ kind }) => kind === "upper"))
            return fail({ why: "extra", text: token.text }, token.at);
          const node: Formula = { is: "atom", name: token.text, terms: [] };
          pieces.push({ text: token.text, node });
          return node;
        }
        i++;
        const right = tokens[i];
        if (right?.kind !== "lower") return fail({ why: "missing", after: "=" });
        i++;
        const same: Formula = { is: "equal", left: token.text, right: right.text };
        const node: Formula = sign === "equal" ? same : { is: "not", of: same };
        if (sign === "unequal") pieces.push({ text: "¬", node });
        pieces.push({ text: `${token.text} = ${right.text}`, node: same });
        return node;
      }
      case "close":
        return fail(after === null ? { why: "close" } : { why: "missing", after });
      default:
        return fail(
          after === null || after === "("
            ? { why: "before", sign: token.text }
            : { why: "missing", after },
        );
    }
  };

  /** A formula up to a closing bracket or the end. */
  const whole = (after: string | null): Formula => {
    const parts = [single(after)];
    const signs: Array<{ is: Connective; piece: Piece; at: number }> = [];
    for (let is = connective(); is; is = connective()) {
      const piece: Piece = { text: SIGNS[is], node: null };
      signs.push({ is, piece, at: tokens[i].at });
      pieces.push(piece);
      i++;
      parts.push(single(SIGNS[is]));
    }
    return group(parts, signs);
  };

  /** Puts the parts of one level together: ∧ and ∨ go before →, and ↔ needs its brackets. */
  const group = (
    parts: Formula[],
    signs: Array<{ is: Connective; piece: Piece; at: number }>,
  ): Formula => {
    if (!signs.length) return parts[0];
    const loose = signs.findIndex(({ is }) => is === "if" || is === "iff");
    if (loose >= 0) {
      const other = signs.findIndex(
        ({ is }, at) => at !== loose && (is === "if" || is === "iff"),
      );
      if (other >= 0)
        fail(
          {
            why: "mixed",
            first: SIGNS[signs[loose].is],
            second: SIGNS[signs[other].is],
          },
          signs[other].at,
        );
      const { is, piece } = signs[loose];
      const node: Formula = {
        is,
        left: group(parts.slice(0, loose + 1), signs.slice(0, loose)),
        right: group(parts.slice(loose + 1), signs.slice(loose + 1)),
      };
      piece.node = node;
      return node;
    }
    const other = signs.find(({ is }) => is !== signs[0].is);
    if (other)
      fail(
        { why: "mixed", first: SIGNS[signs[0].is], second: SIGNS[other.is] },
        other.at,
      );
    return parts.slice(1).reduce((left, right, at) => {
      const node: Formula = { is: signs[at].is, left, right };
      signs[at].piece.node = node;
      return node;
    }, parts[0]);
  };

  const formula = whole(null);
  if (i < tokens.length)
    fail(
      tokens[i].kind === "close"
        ? { why: "close" }
        : { why: "extra", text: tokens[i].text },
    );
  const free = freeVariable(formula, []);
  if (free) {
    const at = tokens.find((token) => token.text === free)?.at ?? 0;
    fail({ why: "free", variable: free }, at);
  }
  return { formula, pieces };
}

/** The formula in a text, or null when it isn't one. */
export function formulaOf(text: string): Formula | null {
  try {
    return readFormula(text).formula;
  } catch {
    return null;
  }
}

function freeVariable(formula: Formula, bound: readonly string[]): string | null {
  const first = (terms: string[]) =>
    terms.find((term) => isVariable(term) && !bound.includes(term)) ?? null;
  switch (formula.is) {
    case "bottom":
      return null;
    case "atom":
      return first(formula.terms);
    case "equal":
      return first([formula.left, formula.right]);
    case "not":
      return freeVariable(formula.of, bound);
    case "all":
    case "some":
      return freeVariable(formula.of, [...bound, formula.variable]);
    default:
      return freeVariable(formula.left, bound) ?? freeVariable(formula.right, bound);
  }
}

export const isSign = (text: string) => /^[∧∨→↔]$/.test(text);

/** The pieces as text, with the spaces a textbook has. */
export const layOut = (pieces: readonly Pick<Piece, "text">[]): string =>
  pieces
    .map(({ text }, i) => {
      if (isSign(text)) return ` ${text} `;
      const next = pieces[i + 1]?.text ?? "";
      return /^[∀∃]/.test(text) && /^\p{L}/u.test(next) ? `${text} ` : text;
    })
    .join("");

/** What someone typed, with real signs and even spaces; as it was when it isn't a formula. */
export function tidy(text: string): string {
  try {
    return layOut(readFormula(text).pieces);
  } catch {
    return text.trim();
  }
}

/** Signs for what is typed on a keyboard, as soon as it can be nothing else. */
export const asTyped = (text: string): string =>
  text
    .replace(/<-+>/g, "↔")
    .replace(/(?<!<)-+>/g, "→")
    .replace(/_\|_|#/g, "⊥")
    .replace(/~/g, "¬")
    .replace(/&&?|\^|\/\\/g, "∧")
    .replace(/\\\//g, "∨")
    .replace(/(?<!_)\|(?!_)/g, "∨")
    .replace(/(?<=[\p{L}\p{N})₀-₉] )v(?= )/gu, "∨")
    .replace(
      /\\(neg|land|lor|to|bot)(?= )|(?<![\p{L}\\])\\?(forall|exists)(?= )/gu,
      (_, sign?: string, quantifier?: string) => {
        const signs: Record<string, string> = {
          forall: "∀",
          exists: "∃",
          neg: "¬",
          land: "∧",
          lor: "∨",
          to: "→",
          bot: "⊥",
        };
        return signs[(sign ?? quantifier)!];
      },
    );

export function piecesOf(formula: Formula): Piece[] {
  const inside = (own: Formula, brackets: boolean): Piece[] =>
    brackets
      ? [{ text: "(", node: null }, ...piecesOf(own), { text: ")", node: null }]
      : piecesOf(own);
  const isBinary = (own: Formula) =>
    own.is === "and" || own.is === "or" || own.is === "if" || own.is === "iff";
  switch (formula.is) {
    case "bottom":
      return [{ text: SIGNS.bottom, node: formula }];
    case "atom": {
      const { name, terms } = formula;
      return [{ text: terms.length ? `${name}(${terms})` : name, node: formula }];
    }
    case "equal":
      return [{ text: `${formula.left} = ${formula.right}`, node: formula }];
    case "not":
      return [
        { text: SIGNS.not, node: formula },
        ...inside(formula.of, isBinary(formula.of)),
      ];
    case "all":
    case "some":
      return [
        { text: SIGNS[formula.is] + formula.variable, node: formula },
        ...inside(formula.of, isBinary(formula.of)),
      ];
    default: {
      const { is, left, right } = formula;
      const loose = is === "if" || is === "iff";
      const brackets = (own: Formula, first: boolean) => {
        if (!isBinary(own)) return false;
        if (loose) return own.is === "if" || own.is === "iff";
        return !(first && own.is === is);
      };
      return [
        ...inside(left, brackets(left, true)),
        { text: SIGNS[is], node: formula },
        ...inside(right, brackets(right, false)),
      ];
    }
  }
}

export const show = (formula: Formula): string => layOut(piecesOf(formula));

const keys = new WeakMap<Formula, string>();
/** The same text for the same formula, whatever brackets it was typed with. */
export function key(formula: Formula): string {
  let own = keys.get(formula);
  if (own === undefined) {
    own = show(formula);
    keys.set(formula, own);
  }
  return own;
}
export const same = (a: Formula, b: Formula): boolean => key(a) === key(b);

export const not = (of: Formula): Formula => ({ is: "not", of });
export const BOTTOM: Formula = { is: "bottom" };

/** The parts right under a formula's main sign. */
export function parts(formula: Formula): Formula[] {
  switch (formula.is) {
    case "bottom":
    case "atom":
    case "equal":
      return [];
    case "not":
    case "all":
    case "some":
      return [formula.of];
    default:
      return [formula.left, formula.right];
  }
}

/** A formula and everything in it, the smallest first, each once. */
export function within(formula: Formula): Formula[] {
  const found = new Map<string, Formula>();
  const visit = (own: Formula) => {
    parts(own).forEach(visit);
    if (!found.has(key(own))) found.set(key(own), own);
  };
  visit(formula);
  return [...found.values()];
}

const allWithin = (formulas: readonly Formula[]) => formulas.flatMap(within);

const inOrder = (a: string, b: string) =>
  a.localeCompare(b, "en", { numeric: true, sensitivity: "variant" });

/** The letters that stand for a sentence, in order. */
export const sentences = (formulas: readonly Formula[]): string[] => [
  ...new Set(
    allWithin(formulas)
      .flatMap((own) => (own.is === "atom" && !own.terms.length ? [own.name] : []))
      .sort(inOrder),
  ),
];

/** The predicates and how many things each is about. */
export const predicates = (
  formulas: readonly Formula[],
): Array<{ name: string; places: number }> =>
  [
    ...new Map(
      allWithin(formulas).flatMap((own) =>
        own.is === "atom" && own.terms.length
          ? [
              [
                `${own.name}/${own.terms.length}`,
                { name: own.name, places: own.terms.length },
              ],
            ]
          : [],
      ),
    ).values(),
  ].sort((a, b) => inOrder(a.name, b.name) || a.places - b.places);

const termsOf = (formula: Formula): string[] =>
  formula.is === "atom"
    ? formula.terms
    : formula.is === "equal"
      ? [formula.left, formula.right]
      : parts(formula).flatMap(termsOf);

/** The names in formulas, in order. */
export const names = (formulas: readonly Formula[]): string[] => [
  ...new Set(
    formulas
      .flatMap(termsOf)
      .filter((term) => !isVariable(term))
      .sort(inOrder),
  ),
];

export const isPropositional = (formula: Formula): boolean =>
  formula.is === "atom"
    ? !formula.terms.length
    : formula.is !== "equal" &&
      formula.is !== "all" &&
      formula.is !== "some" &&
      parts(formula).every(isPropositional);

/** A formula with one term in the place of another, except where a quantifier binds it. */
export function swap(formula: Formula, from: string, to: string): Formula {
  const term = (own: string) => (own === from ? to : own);
  switch (formula.is) {
    case "bottom":
      return formula;
    case "atom":
      return { ...formula, terms: formula.terms.map(term) };
    case "equal":
      return { ...formula, left: term(formula.left), right: term(formula.right) };
    case "not":
      return { ...formula, of: swap(formula.of, from, to) };
    case "all":
    case "some":
      return formula.variable === from
        ? formula
        : { ...formula, of: swap(formula.of, from, to) };
    default:
      return {
        ...formula,
        left: swap(formula.left, from, to),
        right: swap(formula.right, from, to),
      };
  }
}

/** What a quantified formula says about one name. */
export const instance = (formula: Quantified, name: string): Formula =>
  swap(formula.of, formula.variable, name);

/**
 * The name a formula is an instance with: a for L(a,b) and ∀x L(x,b). Undefined when it is no
 * instance, and null when the variable isn't in the formula, so that any name does.
 */
export function instanceName(
  quantified: Quantified,
  formula: Formula,
): string | null | undefined {
  if (same(quantified.of, formula)) return null;
  return names([formula]).find((name) => same(instance(quantified, name), formula));
}
