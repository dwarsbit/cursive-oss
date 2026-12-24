import { t } from "@scholarkit/i18n";
import { ExpressionError } from "@scholarkit/automata";

/** What is wrong with an expression someone typed, and where. */
export function expressionProblem(error: unknown, text: string): string {
  if (!(error instanceof ExpressionError)) throw error;
  const { why, at } = error;
  const position = at + 1;
  switch (why) {
    case "open":
      return t("The bracket at position {position} is never closed.", { position });
    case "close":
      return t("The closing bracket at position {position} was never opened.", {
        position,
      });
    case "repeat":
      return t(
        "There is nothing before the {symbol} at position {position} to repeat.",
        {
          symbol: [...text][at] ?? "*",
          position,
        },
      );
    case "end":
      return text.trim()
        ? t(
            "Something is missing at position {position}. For the empty word, type ε.",
            {
              position,
            },
          )
        : t("Type a regular expression first.");
  }
}
