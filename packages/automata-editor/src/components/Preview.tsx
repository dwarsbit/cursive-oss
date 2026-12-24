import {
  boundsOf,
  drawingOf,
  edgesOf,
  isAutomaton,
  padded,
  readGrammar,
  type Box,
} from "@scholarkit/automata";
import type { ReactNode } from "react";
import type { Example } from "../lib/examples";
import { kindLabel } from "../lib/words";
import { Drawing } from "./Drawing";
import { Side } from "./Maths";
import { Strokes } from "./Strokes";

type Shown = ReturnType<Example["make"]>;

/** What is in a document at a glance: its drawing, or its rules. */
export function Preview({ doc }: { doc: Shown }) {
  return (
    <>
      <Inside doc={doc} />
      <p>{kindLabel(doc)}</p>
    </>
  );
}

function Inside({ doc }: { doc: Shown }) {
  if (isAutomaton(doc)) {
    const { states, start } = doc;
    const edges = edgesOf(doc);
    return (
      <Fitted box={padded(boundsOf(states, edges, start), 4)}>
        <Drawing states={states} edges={edges} start={start} />
      </Fitted>
    );
  }
  if (doc.kind === "lsystem") {
    const turtle = drawingOf(doc);
    return (
      <Fitted box={padded(turtle.box, 4)} className="sketch">
        <Strokes turtle={turtle} width={doc.width} />
      </Fitted>
    );
  }
  const { spaced } = readGrammar(doc.text, doc.split);
  return (
    <ul className="preview-rules">
      {doc.text.split("\n").map((rule, i) => (
        <li key={i}>
          <Side spaced={spaced}>{rule}</Side>
        </li>
      ))}
    </ul>
  );
}

/** The most room for a drawing in the card. */
const WIDTH = 368;
const HEIGHT = 230;

/** A drawing in the room there is, never larger than on the page. */
function Fitted({
  box: { x, y, width, height },
  className,
  children,
}: {
  box: Box;
  className?: string;
  children: ReactNode;
}) {
  const scale = Math.min(1, WIDTH / width, HEIGHT / height);
  return (
    <svg
      className={className}
      viewBox={`${x} ${y} ${width} ${height}`}
      width={width * scale}
      height={height * scale}
    >
      {children}
    </svg>
  );
}
