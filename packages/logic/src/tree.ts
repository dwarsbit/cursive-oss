import { endOf, readCites, type Checked } from "./check.js";
import type { Formula } from "./formula.js";
import type { RuleId } from "./model.js";

/** A proof as a tree: what a formula follows from is above it. */
export interface TreeNode {
  text: string;
  formula: Formula | null;
  /** The rule that leads here; null for a premise or an assumption. */
  rule: RuleId | null;
  /** The assumptions this rule closes, by their numbers. */
  closes: number[];
  /** The number of an assumption that is closed further down. */
  closed?: number;
  /** The line it is on in the proof, from 1. */
  line: number;
  /** The line doesn't follow, or isn't done yet. */
  gap: boolean;
  above: TreeNode[];
}

export interface Tree {
  root: TreeNode;
  /** The assumptions in the tree that nothing closes, by line. */
  open: number[];
  /** Which line closes which assumption, by number. */
  closed: Array<{ number: number; line: number; by: RuleId }>;
}

/** Larger trees than this don't fit anywhere. */
const MOST_NODES = 1_500;

/**
 * The tree that ends in a line, the last one unless said otherwise. A line that is used twice is
 * in the tree twice. Null when there is no line, and "large" when it doesn't fit.
 */
export function treeOf(checked: Checked, from?: number): Tree | "large" | null {
  const { lines, scopes, verdicts } = checked;
  let last = from ?? lines.length - 1;
  while (last >= 0 && !lines[last].text.trim()) last--;
  if (last < 0) return null;

  const numbers = new Map<number, number>();
  const closed: Tree["closed"] = [];
  const open = new Set<number>();
  let count = 0;

  const grow = (at: number, closing: ReadonlySet<number>): TreeNode => {
    if (++count > MOST_NODES) throw new RangeError("large");
    const { text, formula, rule, cites: written } = lines[at];
    const node: TreeNode = {
      text,
      formula,
      rule: null,
      closes: [],
      line: at + 1,
      gap: verdicts[at].is !== "good",
      above: [],
    };
    if (rule === "PR" || rule === "AS") {
      if (closing.has(at)) node.closed = at;
      else open.add(at);
      return node;
    }
    const cites = readCites(written);
    if (node.gap || rule === null || "unreadable" in cites) {
      node.gap = true;
      return node;
    }
    // Repeating a line does nothing in a tree.
    if (rule === "R" && "line" in cites[0]) return grow(cites[0].line - 1, closing);
    node.rule = rule;
    const starts: number[] = [];
    for (const cite of cites) {
      if ("line" in cite) node.above.push(grow(cite.line - 1, closing));
      else {
        const start = cite.from - 1;
        starts.push(start);
        node.above.push(grow(endOf(scopes, start), new Set([...closing, start])));
      }
    }
    // Numbered from the top down, once what is above has its numbers.
    for (const start of starts) {
      if (!node.above.some((own) => has(own, start))) continue;
      if (!numbers.has(start)) {
        numbers.set(start, numbers.size + 1);
        closed.push({ number: numbers.get(start)!, line: start + 1, by: rule });
      }
      node.closes.push(numbers.get(start)!);
    }
    return node;
  };
  const has = (node: TreeNode, start: number): boolean =>
    node.closed === start || node.above.some((own) => has(own, start));
  const number = (node: TreeNode): TreeNode => ({
    ...node,
    ...(node.closed === undefined ? {} : { closed: numbers.get(node.closed) }),
    above: node.above.map(number),
  });

  try {
    const root = number(grow(last, new Set()));
    return {
      root,
      open: [...open].sort((a, b) => a - b).map((own) => own + 1),
      closed,
    };
  } catch (error) {
    if (error instanceof RangeError) return "large";
    throw error;
  }
}
