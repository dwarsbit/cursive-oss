import { describe, expect, it } from "vitest";
import { fileName } from "./use-project";

describe("fileName", () => {
  it("keeps a photo's own name", () => {
    expect(fileName(new File([""], "Whiteboard.jpg", { type: "image/jpeg" }))).toBe(
      "Whiteboard.jpg",
    );
  });

  it("names a photo from the camera by when it was taken", () => {
    const taken = new Date(2027, 0, 12, 9, 30, 5);
    expect(fileName(new File([""], "image.jpg", { type: "image/jpeg" }), taken)).toBe(
      "Photo 2027-01-12 09.30.05.jpg",
    );
    expect(fileName(new File([""], "", { type: "image/png" }), taken)).toBe(
      "Photo 2027-01-12 09.30.05.png",
    );
  });
});
