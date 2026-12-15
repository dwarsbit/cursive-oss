/**
 * The pictures a site's look makes on the device: its browser tab icon from the logo, and the
 * card a shared link shows from the logo, the site's name and its color. Both are PNG files,
 * uploaded to the project like any other file.
 */

/** The SHA-256 of some bytes, as the server names stored files. */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function loadImage(bytes: Uint8Array, type: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    // The decoded image stays usable after its address is gone.
    URL.revokeObjectURL(url);
  }
}

async function pngOf(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("The picture couldn't be made.");
  return new Uint8Array(await blob.arrayBuffer());
}

/** Draws `image` inside the box, whole and centered. */
function contain(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
) {
  const width = image.naturalWidth || size;
  const height = image.naturalHeight || size;
  const scale = Math.min(size / width, size / height);
  const w = width * scale;
  const h = height * scale;
  context.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h);
}

/** A 180 × 180 PNG of the logo on white, for the browser tab and a phone's home screen. */
export async function iconFromLogo(
  bytes: Uint8Array,
  type: string,
): Promise<Uint8Array> {
  const image = await loadImage(bytes, type);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 180;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, 180, 180);
  contain(context, image, 14, 14, 152);
  return pngOf(canvas);
}

/** The card a shared link shows: 1200 × 630, the site's color with its logo and name. */
export async function shareCard({
  name,
  color,
  logo,
}: {
  name: string;
  color: string;
  logo: { bytes: Uint8Array; type: string } | null;
}): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext("2d")!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1200, 630);
  let x = 80;
  if (logo) {
    const image = await loadImage(logo.bytes, logo.type);
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.roundRect(80, 400, 150, 150, 28);
    context.fill();
    contain(context, image, 95, 415, 120);
    x = 270;
  }
  context.fillStyle = "#ffffff";
  context.textBaseline = "middle";
  let size = 72;
  const font = (px: number) =>
    `700 ${px}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
  context.font = font(size);
  while (size > 36 && context.measureText(name).width > 1120 - x) {
    size -= 4;
    context.font = font(size);
  }
  context.fillText(name, x, logo ? 475 : 475, 1120 - x);
  return pngOf(canvas);
}

/** The WCAG contrast of a #rrggbb color with white. */
export function contrastWithWhite(hex: string): number {
  const channel = (index: number) => {
    const c = parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
  return 1.05 / (luminance + 0.05);
}
