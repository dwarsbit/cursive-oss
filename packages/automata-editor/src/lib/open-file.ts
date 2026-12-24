import { t } from "@scholarkit/i18n";
import { JflapError, newId, readExpression, readJflap } from "@scholarkit/automata";
import { expressionProblem } from "./expressions";
import { pickFile, toast } from "@scholarkit/small-app";
import type { Add } from "./convert";

/** Asks for a JFLAP file and opens it. */
export async function openFile(add: Add) {
  const file = await pickFile(".jff,.jflap,.xml");
  if (file) await openJflap(file, add);
}

/** Far more than any automaton someone drew. */
const MOST_BYTES = 5_000_000;

export async function openJflap(file: File, add: Add) {
  const name = file.name.replace(/\.[^.]+$/, "");
  if (file.size > MOST_BYTES)
    return toast({ text: t("“{name}” is too large to open.", { name: file.name }) });
  const text = await file.text();
  try {
    const found = readJflap(text, name);
    if (found.kind !== "expression") return add(found);
    openExpression(found.expression, name, add);
  } catch (error) {
    toast({ text: problem(error, file.name) });
  }
}

/** Opens the conversion of an expression to an automaton; throws when it isn't one. */
export function openExpression(expression: string, name: string, add: Add) {
  readExpression(expression);
  add({
    kind: "conversion",
    id: newId(),
    name,
    to: "nfa",
    source: expression,
    step: 0,
  });
}

function problem(error: unknown, name: string): string {
  if (!(error instanceof JflapError)) return expressionProblem(error, name);
  switch (error.why) {
    case "format":
      return t("“{name}” isn’t a file JFLAP saved. Pick a .jff file.", { name });
    case "blocks":
      return t(
        "“{name}” is a Turing machine with building blocks, which we can’t open yet.",
        { name },
      );
    case "kind":
      return t("“{name}” holds something we can’t open yet: {kind}.", {
        name,
        kind: error.kind,
      });
  }
}
