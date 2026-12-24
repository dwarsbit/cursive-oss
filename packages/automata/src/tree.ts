import { CHAR, round, type Box, type Point } from "./geometry.js";
import { EPSILON } from "./model.js";
import type { TreeNode } from "./parse.js";
import { padded, type Mark, type Picture } from "./picture.js";
import { symbolInMath } from "./tikz.js";

/** From one row of a tree to the next, and the room between two symbols. */
const ROW = 66;
const GAP = 34;
const SIZE = 15;

export const labelOf = ({ symbol }: Pick<TreeNode, "symbol">): string =>
  symbol || EPSILON;

const widthOf = (node: TreeNode) => [...labelOf(node)].length * CHAR * (SIZE / 14);

export interface TreePlaces {
  /** Where each node is, by its place in the list; the ones outside the trees are missing. */
  at: Map<number, Point>;
  box: Box;
}

/** Trees side by side, each parent in the middle over its children. */
export function placeTree(
  nodes: readonly TreeNode[],
  roots: readonly number[],
): TreePlaces {
  const at = new Map<number, Point>();
  let right = 0;
  let deep = 0;
  const place = (id: number, depth: number): number => {
    const node = nodes[id];
    deep = Math.max(deep, depth);
    const own = widthOf(node);
    let x: number;
    if (!node.children.length) {
      x = right + own / 2;
      right += own + GAP;
    } else {
      const before = right;
      const places = node.children.map((child) => place(child, depth + 1));
      x = (places[0] + places.at(-1)!) / 2;
      // A long name over a short child still needs its own room.
      right = Math.max(right, before + own + GAP, x + own / 2 + GAP);
    }
    at.set(id, { x, y: depth * ROW });
    return x;
  };
  for (const root of roots) place(root, 0);
  const lefts = [...at].map(([id, { x }]) => x - widthOf(nodes[id]) / 2);
  const left = Math.min(0, ...lefts);
  return {
    at,
    box: {
      x: left,
      y: -12,
      width: Math.max(1, right - GAP - left),
      height: deep * ROW + 24,
    },
  };
}

/** A tree's lines: from under a parent to above each child. */
export const branch = (from: Point, to: Point): [Point, Point] => [
  { x: from.x, y: from.y + 13 },
  { x: to.x, y: to.y - 14 },
];

export function treePicture(
  nodes: readonly TreeNode[],
  roots: readonly number[],
): Picture {
  const { at, box } = placeTree(nodes, roots);
  const marks: Mark[] = [];
  for (const [id, place] of at) {
    for (const child of nodes[id].children) {
      const [from, to] = branch(place, at.get(child)!);
      marks.push({ is: "line", from, parts: [[to]], width: 1.2 });
    }
    marks.push({
      is: "text",
      at: place,
      text: labelOf(nodes[id]),
      size: SIZE,
      mono: true,
    });
  }
  return { box: padded(box), marks };
}

/** The tree as a tikzpicture that needs nothing but TikZ itself. */
export function treeTikz(nodes: readonly TreeNode[], roots: readonly number[]): string {
  const { at } = placeTree(nodes, roots);
  const cm = (units: number) => round(units / 55);
  const name = new Map([...at.keys()].map((id, i) => [id, `n${i}`]));
  const text = (node: TreeNode) =>
    `$${node.symbol ? symbolInMath(node.symbol, node.variable) : "\\varepsilon"}$`;
  return [
    "\\begin{tikzpicture}",
    ...[...at].map(
      ([id, { x, y }]) =>
        `  \\node (${name.get(id)}) at (${cm(x)}, ${cm(-y)}) {${text(nodes[id])}};`,
    ),
    ...[...at.keys()].flatMap((id) =>
      nodes[id].children.map(
        (child) => `  \\draw (${name.get(id)}) -- (${name.get(child)});`,
      ),
    ),
    "\\end{tikzpicture}",
  ].join("\n");
}
