import type { SymbolHost } from "@scholarkit/editor/lib/workspace";
import { insertionOf, SymbolFinder, type TexSymbol } from "@scholarkit/symbols";

/** Cursive draws its equations with KaTeX, so it offers what that knows. */
const shown = (symbol: TexSymbol) => Boolean(symbol.katex);

/** The finder of the equation field, on a computer and a phone. */
function FindSymbol({ onPick }: { onPick: (tex: string, caret: number) => void }) {
  return (
    <SymbolFinder
      wide
      offers={shown}
      // On a phone the keyboard would cover the drawing area.
      autoFocus={matchMedia("(pointer: fine)").matches}
      onPick={(symbol) => {
        const { text, caret } = insertionOf(symbol);
        onPick(text, caret);
      }}
    />
  );
}

export const symbolHost: SymbolHost = { Finder: FindSymbol };
