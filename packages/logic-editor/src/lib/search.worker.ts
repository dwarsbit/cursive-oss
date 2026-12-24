import { counterexample, formulaOf } from "@scholarkit/logic";

/** Looks for a counterexample beside the page, which goes on working meanwhile. */
self.onmessage = ({
  data,
}: MessageEvent<{ premises: string[]; conclusion: string }>) => {
  const premises = data.premises.flatMap((text) => formulaOf(text) ?? []);
  const conclusion = formulaOf(data.conclusion);
  self.postMessage(
    conclusion
      ? counterexample(premises, conclusion, 4, 5_000)
      : { world: null, upTo: 0 },
  );
};
