import { describe, expect, it } from "vitest";
import { qrPath } from "@scholarkit/account-menu/qr";
import { posterLink, shortLink } from "./qr";

describe("a poster's QR code", () => {
  it("opens the poster's page by its file", () => {
    const site = { url: "https://scholark.it/@marit/talks/", published: true };
    expect(posterLink(site, "Posters/Triage trust.md")).toBe(
      "https://scholark.it/@marit/talks/_page/Posters/Triage%20trust.md",
    );
    expect(shortLink("https://scholark.it/@marit/talks/")).toBe(
      "scholark.it/@marit/talks/",
    );
  });

  it("is a square of modules with a quiet zone", () => {
    const { size, d } = qrPath("https://scholark.it/@marit/talks/_page/Poster.md");
    // A version 4 code (33 modules) holds this address; 4 modules of quiet zone on each side.
    expect(size).toBe(33 + 8);
    expect(d.startsWith("M4 4h1v1h-1z")).toBe(true);
  });
});
