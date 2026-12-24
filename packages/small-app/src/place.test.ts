import { describe, expect, it } from "vitest";
import { placeBeside } from "./place";

const card = { width: 300, height: 200 };
const room = { width: 1200, height: 800 };
const row = (left: number, top: number, width = 400) => ({
  left,
  right: left + width,
  top,
  bottom: top + 34,
});

describe("placeBeside", () => {
  it("goes at the right, in the middle of the row", () => {
    expect(placeBeside(row(150, 400), card, room)).toEqual({ left: 558, top: 317 });
  });

  it("goes at the left when the right has no room", () => {
    expect(placeBeside(row(600, 400), card, room)).toEqual({ left: 292, top: 317 });
  });

  it("stays in the window", () => {
    expect(placeBeside(row(150, 0), card, room).top).toBe(8);
    expect(placeBeside(row(150, 760), card, room).top).toBe(592);
  });

  it("goes under a row that is as wide as the window, or over it", () => {
    const narrow = { width: 500, height: 800 };
    expect(placeBeside(row(20, 300, 460), card, narrow)).toEqual({
      left: 20,
      top: 342,
    });
    expect(placeBeside(row(20, 700, 460), card, narrow)).toEqual({
      left: 20,
      top: 492,
    });
  });
});
