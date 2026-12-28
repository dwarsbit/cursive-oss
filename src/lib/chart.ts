import { isShown } from "@scholarkit/features";
import { useChart, type ChartHost } from "@scholarkit/chart-editor/host";

type Chart = ReturnType<typeof useChart>;

/** Charts in pages. Null while Chart is hidden. */
export const useChartHere: (host: ChartHost) => Chart | null =
  __CHART__ && isShown("chart") ? useChart : () => null;
