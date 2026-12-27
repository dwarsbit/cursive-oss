import { useChart, type ChartHost } from "@scholarkit/chart-editor/host";

type Chart = ReturnType<typeof useChart>;

/** Charts in pages. Null while Chart is hidden: vite.config.ts says when. */
export const useChartHere: (host: ChartHost) => Chart | null = __CHART__
  ? useChart
  : () => null;
