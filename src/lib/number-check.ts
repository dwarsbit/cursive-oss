import { numbersIn, type NumberFound } from "@scholarkit/chart-editor/number-check";

/** The results of tests on a page. None while the tests are hidden: vite.config.ts says when. */
export const testsOnPage: (path: string, markdown: string) => NumberFound[] =
  __CHART_TESTS__
    ? (path, markdown) => numbersIn(path, markdown, "markdown")
    : () => [];
