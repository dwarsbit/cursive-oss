import { t } from "@scholarkit/i18n";
import {
  dressed,
  isTrue,
  MOST_THINGS,
  names as namesIn,
  place,
  predicates as predicatesIn,
  sentences,
  worldPicture,
  type Formula,
  type Look,
  type World,
} from "@scholarkit/logic";
import { Check, Minus, Plus, X } from "lucide-react";
import { useMemo } from "react";
import { IconButton } from "@scholarkit/small-app";
import { Drawing } from "./Drawing";
import { Formula as Shown } from "./Math";

export interface Argument {
  premises: Array<{ text: string; formula: Formula }>;
  conclusion: { text: string; formula: Formula };
}

export const againstArgument = (argument: Argument, world: World): boolean =>
  argument.premises.every(({ formula }) => isTrue(formula, world)) &&
  !isTrue(argument.conclusion.formula, world);

/** A small world, and what of the argument is true in it. */
export function WorldView({
  argument,
  world,
  look,
  onChange,
  values = true,
  most = MOST_THINGS,
}: {
  argument: Argument;
  world: World;
  look: Look;
  /** Makes the world the reader's own; without it there is only to look. */
  onChange?: (world: World, key?: string) => void;
  /** Whether it says what is true: not while that is the question. */
  values?: boolean;
  /** The most things it can have. */
  most?: number;
}) {
  const formulas = useMemo(
    () => [...argument.premises, argument.conclusion].map(({ formula }) => formula),
    [argument],
  );
  const called = useMemo(() => namesIn(formulas), [formulas]);
  // A name the world doesn't know yet, after a change of the argument, is for the first thing.
  const whole = useMemo(
    () => ({
      ...world,
      names: Object.fromEntries(called.map((name) => [name, world.names[name] ?? 0])),
    }),
    [world, called],
  );
  const picture = useMemo(() => worldPicture(whole, [], "katex"), [whole]);
  const all = [
    ...argument.premises.map((own) => ({ ...own, kind: t("Premise") })),
    { ...argument.conclusion, kind: t("Conclusion") },
  ];
  return (
    <div className="world">
      <div className="world-picture">
        <Drawing picture={picture} label={t("The counterexample as a picture")} />
      </div>
      <div className="world-side">
        {values && (
          <table className="world-values">
            <tbody>
              {all.map(({ kind, text, formula }, i) => {
                const own = isTrue(formula, whole);
                return (
                  <tr key={i}>
                    <th scope="row">{kind}</th>
                    <td>
                      <Shown text={text} />
                    </td>
                    <td data-true={own}>
                      {own ? <Check aria-hidden /> : <X aria-hidden />}
                      {own ? t("True") : t("False")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {onChange && (
          <WorldEditor
            formulas={formulas}
            world={whole}
            look={look}
            onChange={onChange}
            most={most}
          />
        )}
      </div>
    </div>
  );
}

const tuples = (size: number, places: number): number[][] =>
  places === 0
    ? [[]]
    : tuples(size, places - 1).flatMap((own) =>
        Array.from({ length: size }, (_, i) => [...own, i]),
      );
const same = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((own, i) => own === b[i]);

/** Three places in a world of six things are 216 boxes. */
const MOST_BOXES = 40;

function WorldEditor({
  formulas,
  world,
  look,
  onChange,
  most,
}: {
  formulas: Formula[];
  world: World;
  look: Look;
  onChange: (world: World, key?: string) => void;
  most: number;
}) {
  const letters = sentences(formulas).map((name) => ({ name, places: 0 }));
  const predicates = predicatesIn(formulas).filter(({ places }) => places > 0);
  const things = Array.from({ length: world.size }, (_, i) => i);
  const resize = (size: number) => {
    const fits = (own: number[]) => own.every((i) => i < size);
    onChange({
      size,
      names: Object.fromEntries(
        Object.entries(world.names).map(([name, own]) => [
          name,
          Math.min(own, size - 1),
        ]),
      ),
      holds: Object.fromEntries(
        Object.entries(world.holds).map(([name, own]) => [name, own.filter(fits)]),
      ),
    });
  };
  const holds = (name: string, places: number) =>
    world.holds[place(name, places)] ?? [];
  const toggle = (name: string, own: number[]) => {
    const before = holds(name, own.length);
    const without = before.filter((one) => !same(one, own));
    onChange({
      ...world,
      holds: {
        ...world.holds,
        [place(name, own.length)]:
          without.length < before.length ? without : [...before, own],
      },
    });
  };
  const box = (name: string, own: number[], text: string, label: string) => {
    const on = holds(name, own.length).some((one) => same(one, own));
    return (
      <button
        key={own.join()}
        type="button"
        aria-pressed={on}
        aria-label={label}
        onClick={() => toggle(name, own)}
      >
        {text}
      </button>
    );
  };
  return (
    <div className="world-editor">
      <div>
        <span>{t("Things")}</span>
        <span className="stepper">
          <IconButton
            label={t("One less")}
            disabled={world.size <= 1}
            onClick={() => resize(world.size - 1)}
          >
            <Minus aria-hidden />
          </IconButton>
          <output>{world.size}</output>
          <IconButton
            label={t("One more")}
            disabled={world.size >= most}
            onClick={() => resize(world.size + 1)}
          >
            <Plus aria-hidden />
          </IconButton>
        </span>
      </div>
      {Object.entries(world.names).map(([name, own]) => (
        <div key={name}>
          <span>
            {t("Who is")} <Shown text={name} />
          </span>
          <span
            className="boxes"
            role="group"
            aria-label={t("Who is {name}", { name })}
          >
            {things.map((thing) => (
              <button
                key={thing}
                type="button"
                aria-pressed={own === thing}
                onClick={() =>
                  onChange({ ...world, names: { ...world.names, [name]: thing } })
                }
              >
                {thing + 1}
              </button>
            ))}
          </span>
        </div>
      ))}
      {[...letters, ...predicates].map(({ name, places }) => {
        const all = tuples(world.size, places);
        const variables = ["x", "y", "z"].slice(0, places);
        const label = dressed(places ? `${name}(${variables.join(", ")})` : name, look);
        return (
          <div key={place(name, places)}>
            <span>
              <Shown text={label} />
            </span>
            {all.length > MOST_BOXES ? (
              <span className="quiet">{t("Too many to show. Use fewer things.")}</span>
            ) : (
              <span
                className="boxes"
                role="group"
                aria-label={t("Where {formula} is true", { formula: label })}
                style={
                  places === 2
                    ? {
                        display: "grid",
                        gridTemplateColumns: `repeat(${world.size}, auto)`,
                      }
                    : undefined
                }
              >
                {all.map((own) =>
                  box(
                    name,
                    own,
                    places ? own.map((i) => i + 1).join(", ") : t("True"),
                    places
                      ? `${name}(${own.map((i) => i + 1).join(", ")})`
                      : t("{name} is true", { name }),
                  ),
                )}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
