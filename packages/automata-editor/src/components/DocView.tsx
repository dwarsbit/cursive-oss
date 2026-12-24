import type { Doc } from "@scholarkit/automata";
import type { View } from "../lib/view";
import { AutomatonView } from "./AutomatonView";
import { ConversionView } from "./ConversionView";
import { GrammarView } from "./GrammarView";
import { LSystemView } from "./LSystemView";

/** A document with everything to do with it; it changes in the store around it. */
export function DocView({ doc, view }: { doc: Doc; view: View }) {
  switch (doc.kind) {
    case "conversion":
      return <ConversionView key={doc.id} doc={doc} />;
    case "grammar":
      return <GrammarView key={doc.id} doc={doc} view={view} />;
    case "lsystem":
      return <LSystemView key={doc.id} doc={doc} />;
    default:
      return <AutomatonView key={doc.id} doc={doc} view={view} />;
  }
}
