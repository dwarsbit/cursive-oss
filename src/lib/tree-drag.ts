/** Where a dragged row lands: before or after a row, or into a folder. */
export type DropPlace = "before" | "after" | "into";

export interface Landing {
  row: string;
  place: DropPlace;
}

/** A row's key for drops: the page or folder path, or `path#index` for a slide. */
export const rowKey = (path: string, index?: number) =>
  index === undefined ? path : `${path}#${index}`;

/** The presentation and index a slide's key names. */
const slideOf = (key: string): [path: string, index: number] => {
  const at = key.lastIndexOf("#");
  return [key.slice(0, at), Number(key.slice(at + 1))];
};

/** A row of the sidebar as it stood when the drag began, without the dragged row's own rows. */
export interface MeasuredRow {
  kind: "page" | "folder" | "slide";
  key: string;
  /** From the top of the list, so it holds while the list scrolls. */
  top: number;
  height: number;
}

/** The row at `y`: above or below all rows it is the first or the last. */
const rowAt = (rows: MeasuredRow[], y: number): MeasuredRow | undefined =>
  rows.findLast((row) => row.top <= y) ?? rows[0];

const half = (row: MeasuredRow, y: number): DropPlace =>
  y < row.top + row.height / 2 ? "before" : "after";

/**
 * Where a page lands when let go at `y`; null leaves it where it is.
 * `siblings` are the rows it stands among, itself included, and `last` is the
 * last page at the top level, for the space below the rows.
 *
 * It reads the rows as they stood before the drag, not as they are drawn: the
 * slot moves the rows under the pointer, and would make the answer jump.
 */
export function pageLanding(
  rows: MeasuredRow[],
  path: string,
  y: number,
  siblings: string[],
  last?: string,
): Landing | null {
  const row = rowAt(rows, y);
  if (!row || row.key === path) return null;
  let landing: Landing;
  if (y >= row.top + row.height) {
    if (last === undefined || last === path) return null;
    landing = { row: last, place: "after" };
  } else if (row.kind === "folder") return { row: row.key, place: "into" };
  // Over a presentation's slides, a page lands under the presentation.
  else if (row.kind === "slide") landing = { row: slideOf(row.key)[0], place: "after" };
  else landing = { row: row.key, place: half(row, y) };
  // Next to the row it already stands next to, it stays.
  const at = siblings.indexOf(path);
  const stays = siblings[landing.place === "before" ? at + 1 : at - 1] === landing.row;
  return at >= 0 && stays ? null : landing;
}

/** Where a slide lands among the slides of its presentation; null leaves it where it is. */
export function slideLanding(
  rows: MeasuredRow[],
  path: string,
  index: number,
  y: number,
): Landing | null {
  const slides = rows.filter(
    (row) => row.kind === "slide" && slideOf(row.key)[0] === path,
  );
  const row = rowAt(slides, y);
  if (!row) return null;
  const landing = { row: row.key, place: half(row, y) };
  return slideTarget(landing, index) === index ? null : landing;
}

/** The index a slide gets when it lands there. */
export function slideTarget(landing: Landing, from: number): number {
  const index = slideOf(landing.row)[1];
  const to = landing.place === "after" ? index + 1 : index;
  return from < to ? to - 1 : to;
}
