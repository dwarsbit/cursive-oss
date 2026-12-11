import { describe, expect, it } from "vitest";
import { DEFAULT_POSTER, smallestPoints } from "./poster";
import {
  dpiOf,
  fitOnSheet,
  pictureSize,
  printSizes,
  slideInches,
  smallestOnSheet,
  unitOnSheet,
} from "./print";

const a0 = DEFAULT_POSTER;

describe("print sizes", () => {
  it("start with the poster's own size, then the smaller A sizes", () => {
    expect(printSizes(a0).map((size) => size.id)).toEqual([
      "a0",
      "a1",
      "a2",
      "a3",
      "a4",
    ]);
    expect(printSizes({ size: "a3", landscape: false }).map((size) => size.id)).toEqual(
      ["a3", "a4"],
    );
    expect(
      printSizes({ size: "in36x48", landscape: false }).map((size) => size.id),
    ).toEqual(["in36x48", "a0", "a1", "a2", "a3", "a4"]);
  });

  it("turn with the poster", () => {
    const [own, , , a3] = printSizes({ size: "a0", landscape: true });
    expect([own.width, own.height]).toEqual([1189, 841]);
    expect([a3.width, a3.height]).toEqual([420, 297]);
    expect(own.name).toBe("A0 · 841 × 1189 mm");
  });
});

describe("a poster on a sheet", () => {
  it("fills a sheet of its own shape", () => {
    const fit = fitOnSheet(a0, { width: 297, height: 420 });
    expect(fit.left).toBeCloseTo(0, 0);
    expect(fit.top).toBeCloseTo(0, 0);
    expect(unitOnSheet(a0, { width: 841, height: 1189 })).toBeCloseTo(1, 2);
  });

  it("is centered on a sheet of another shape", () => {
    const fit = fitOnSheet(
      { size: "in36x48", landscape: false },
      { width: 297, height: 420 },
    );
    expect(fit.left).toBeCloseTo(0, 0);
    expect(fit.top).toBeGreaterThan(10);
  });

  it("has its smallest text in points, as the panel says at full size", () => {
    expect(smallestOnSheet(a0, { width: 841, height: 1189 })).toBe(smallestPoints(a0));
    expect(smallestOnSheet(a0, { width: 297, height: 420 })).toBe(8);
  });
});

describe("images and pictures", () => {
  it("count dots per inch", () => {
    expect(dpiOf(1500, 254)).toBe(150);
    expect(dpiOf(480, 238)).toBe(51);
    expect(dpiOf(10, 0)).toBe(Infinity);
  });

  it("make a picture 3200 pixels on its long side", () => {
    expect(pictureSize(a0)).toMatchObject({ width: 2263, height: 3200 });
    expect(pictureSize({ size: "a0", landscape: true })).toMatchObject({
      width: 3200,
      height: 2263,
    });
  });

  it("make a slide the size of the sheet", () => {
    const slide = slideInches(a0);
    expect(slide.width).toBeCloseTo(33.11, 2);
    expect(slide.height).toBeCloseTo(46.81, 2);
  });
});
