interface Size {
  width: number;
  height: number;
}

/** The space between a card and what it belongs to, and to the edge of the window. */
const GAP = 8;

const keep = (value: number, most: number) => Math.max(GAP, Math.min(value, most));

/**
 * Where a card goes: beside the row it belongs to, so the rows under it stay in reach, or
 * else under it, or over it.
 */
export function placeBeside(
  row: Pick<DOMRect, "left" | "right" | "top" | "bottom">,
  card: Size,
  room: Size,
): { left: number; top: number } {
  const lastLeft = room.width - card.width - GAP;
  const lastTop = room.height - card.height - GAP;
  const right = row.right + GAP;
  const left = row.left - card.width - GAP;
  if (right <= lastLeft || left >= GAP)
    return {
      left: right <= lastLeft ? right : left,
      top: keep((row.top + row.bottom - card.height) / 2, lastTop),
    };
  const under = row.bottom + GAP;
  return {
    left: keep(row.left, lastLeft),
    top: under <= lastTop ? under : Math.max(GAP, row.top - card.height - GAP),
  };
}
