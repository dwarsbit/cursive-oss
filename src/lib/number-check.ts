import { isShown } from "@scholarkit/features";
import { numbersIn, type NumberFound } from "@scholarkit/chart-editor/number-check";

/** The results of tests on a page. None while the tests are hidden. */
export const testsOnPage: (path: string, markdown: string) => NumberFound[] =
  __CHART_TESTS__ && isShown("chart-tests")
    ? (path, markdown) => numbersIn(path, markdown, "markdown")
    : () => [];
