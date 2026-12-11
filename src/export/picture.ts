import { t } from "@scholarkit/i18n";
import { posterLayout, type PosterSettings } from "@/posters/poster";
import { pictureSize } from "@/posters/print";
import { inlined, styles } from "./html";

/**
 * A poster as a PNG picture, for social media or a conference app. The
 * poster as it prints, with the app's styles, typefaces and images inside,
 * goes into an SVG picture, which the browser draws onto a canvas at
 * PICTURE_SIDE pixels on its long side.
 */

const XHTML = "http://www.w3.org/1999/xhtml";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function makePosterPng(
  root: HTMLElement,
  settings: PosterSettings,
): Promise<Uint8Array> {
  const sheet = root.querySelector<HTMLElement>(".poster-sheet");
  if (!sheet) throw new Error(t("There is no poster to draw."));
  const layout = posterLayout(settings);
  const size = pictureSize(settings);

  const copy = sheet.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("[contenteditable]").forEach((element) => {
    element.removeAttribute("contenteditable");
  });
  copy.querySelectorAll("button").forEach((element) => element.remove());
  const originals = sheet.querySelectorAll("img");
  const copies = copy.querySelectorAll("img");
  for (let i = 0; i < copies.length; i++) {
    const src = originals[i]?.currentSrc || originals[i]?.src;
    if (src) copies[i].setAttribute("src", await inlined(src));
  }
  Object.assign(copy.style, {
    left: "0",
    top: "0",
    transform: "none",
    boxShadow: "none",
  });

  const look = getComputedStyle(sheet);
  const frame = document.createElementNS(XHTML, "div") as HTMLDivElement;
  frame.className = "print-root";
  frame.style.cssText = [
    "position: relative",
    "visibility: visible",
    "z-index: auto",
    `width: ${layout.width}px`,
    `height: ${layout.height}px`,
    "overflow: hidden",
    `font-family: ${look.fontFamily}`,
    `transform: scale(${size.scale})`,
    "transform-origin: 0 0",
  ].join("; ");
  const css = document.createElementNS(XHTML, "style");
  css.textContent = await styles();
  frame.append(css, copy);

  const markup = new XMLSerializer().serializeToString(frame);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}">` +
    `<foreignObject x="0" y="0" width="${size.width}" height="${size.height}">${markup}</foreignObject>` +
    "</svg>";
  const image = new Image();
  image.width = size.width;
  image.height = size.height;
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(t("This browser can’t draw the picture."));
  // WebKit draws the typefaces only once the picture has been drawn before.
  context.drawImage(image, 0, 0);
  await wait(120);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, size.width, size.height);
  context.drawImage(image, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error(t("This browser can’t draw the picture."));
  return new Uint8Array(await blob.arrayBuffer());
}
