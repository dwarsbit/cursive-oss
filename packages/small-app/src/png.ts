// PNG files that know how large they are on paper.

import { toPng } from "./files";

const crcOf = (bytes: Uint8Array): number => {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
};

/** The start of a PNG and its first part, which always has the same length. */
const HEAD = 8 + 25;

/** Writes how large a PNG is on paper, so that Word and journals show it at its size. */
export function withDpi(png: Uint8Array, dpi: number): Uint8Array {
  const part = new Uint8Array(21);
  const view = new DataView(part.buffer);
  view.setUint32(0, 9);
  part.set(new TextEncoder().encode("pHYs"), 4);
  const meter = Math.round(dpi / 0.0254);
  view.setUint32(8, meter);
  view.setUint32(12, meter);
  part[16] = 1;
  view.setUint32(17, crcOf(part.subarray(4, 17)));
  const out = new Uint8Array(png.length + part.length);
  out.set(png.subarray(0, HEAD));
  out.set(part, HEAD);
  out.set(png.subarray(HEAD), HEAD + part.length);
  return out;
}

/** An SVG of `width` by `height` pixels as a PNG with this many dots in an inch of paper. */
export async function pngOf(
  svg: string,
  { width, height }: { width: number; height: number },
  dpi: number,
): Promise<Blob> {
  const large = svg.replace(
    / width="[\d.]+" height="[\d.]+"/,
    ` width="${Math.round((width / 96) * dpi)}" height="${Math.round((height / 96) * dpi)}"`,
  );
  const png = new Uint8Array(await (await toPng(large)).arrayBuffer());
  return new Blob([withDpi(png, dpi) as BlobPart], { type: "image/png" });
}
