import main from "katex/dist/fonts/KaTeX_Main-Regular.woff2?inline";
import bold from "katex/dist/fonts/KaTeX_Main-Bold.woff2?inline";
import italic from "katex/dist/fonts/KaTeX_Math-Italic.woff2?inline";

const face = (family: string, rest: string, url: string) =>
  `@font-face{font-family:${family};${rest};src:url(${url}) format("woff2")}`;

/** The fonts of a picture, inside it: a picture on its own can't use the page's. */
export const css = [
  face("KaTeX_Main", "font-weight:400", main),
  face("KaTeX_Main", "font-weight:700", bold),
  face("KaTeX_Math", "font-style:italic", italic),
].join("");
