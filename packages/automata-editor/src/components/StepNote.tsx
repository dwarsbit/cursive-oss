import { t } from "@scholarkit/i18n";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Playable, Telling } from "../lib/run";
import { Said, Sym } from "./Maths";

/** What a step does, right under what it is about, with the buttons to go on. */
export function Note({
  lead,
  text,
  look,
  before,
  after,
  children,
}: Telling & {
  look?: "good" | "bad";
  /** In front of the words, such as a tape. */
  before?: ReactNode;
  /** Under the words. */
  after?: ReactNode;
  /** The buttons. */
  children: ReactNode;
}) {
  return (
    <div className="note">
      {before}
      <div className="note-text">
        <p role="status" data-look={look}>
          {lead && <b>{lead} </b>}
          <Said>{text}</Said>
        </p>
        {after}
      </div>
      <div className="note-actions">{children}</div>
    </div>
  );
}

/** In a low window what steps are about may be out of sight, or the buttons under it. */
export function showSteps(above: HTMLElement | null) {
  requestAnimationFrame(() => {
    const note = above?.nextElementSibling;
    if (note?.matches(".note"))
      note.scrollIntoView({ block: "nearest", behavior: "smooth" });
    else above?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}

/** Steps through a run: the word, the stack or the tapes, and what happens. */
export function StepNote({
  run,
  step,
  onStep,
}: {
  run: Playable;
  step: number;
  onStep: (step: number) => void;
}) {
  const [playing, setPlaying] = useState(false);
  const done = step >= run.length;
  const next = useRef(() => {});
  useEffect(() => {
    next.current = () => {
      if (step + 1 >= run.length) setPlaying(false);
      onStep(Math.min(run.length, step + 1));
    };
  });
  useEffect(() => {
    if (!playing) return;
    // A long run goes faster: nobody waits an hour for a Turing machine.
    const pause = Math.max(60, Math.min(600, 20_000 / Math.max(1, run.length)));
    const timer = window.setInterval(() => next.current(), pause);
    return () => window.clearInterval(timer);
  }, [playing, run.length]);

  // The symbol at work stays in sight in a long word, a deep stack or a far part of a tape.
  const tapes = useRef<HTMLDivElement>(null);
  useEffect(() => {
    for (const row of tapes.current?.querySelectorAll(".cells") ?? []) {
      const now = row.querySelector<HTMLElement>("[data-look=now]");
      if (now)
        row.scrollLeft = now.offsetLeft - (row.clientWidth - now.offsetWidth) / 2;
    }
  }, [step, run]);

  const { rows, lead, text } = run.at(Math.min(step, run.length));
  // Without steps the word is empty, and there is no row to show.
  const shown = rows.filter(({ label, cells }) => label || cells.length);
  return (
    <Note
      lead={lead}
      text={text}
      look={
        !done
          ? undefined
          : run.verdict === "accepted"
            ? "good"
            : run.verdict === "rejected"
              ? "bad"
              : undefined
      }
      before={
        shown.length > 0 && (
          <div className="tapes" ref={tapes}>
            {shown.map(({ label, cells }, i) => (
              <div key={i} className="tape">
                {label && <span>{label}</span>}
                <div className="cells">
                  {cells.map(({ symbol, look }, j) => (
                    <span key={j} data-look={look}>
                      <Sym>{symbol}</Sym>
                    </span>
                  ))}
                  {!cells.length && <em>{t("empty")}</em>}
                </div>
              </div>
            ))}
          </div>
        )
      }
    >
      <button
        type="button"
        className="button"
        disabled={step === 0}
        onClick={() => onStep(step - 1)}
      >
        <ChevronLeft aria-hidden />
        {t("Back")}
      </button>
      <button
        type="button"
        className="button"
        disabled={done}
        onClick={() => onStep(step + 1)}
      >
        {t("Step")}
        <ChevronRight aria-hidden />
      </button>
      <button
        type="button"
        className="button is-quiet"
        disabled={!run.length}
        onClick={() => {
          if (!playing && done) onStep(0);
          setPlaying(!playing);
        }}
      >
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        {playing ? t("Pause") : t("Run")}
      </button>
    </Note>
  );
}
