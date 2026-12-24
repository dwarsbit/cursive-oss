import {
  canUse,
  canUseSubproof,
  check,
  endOf,
  openAt,
  writeCites,
  type Checked,
  type Cite,
} from "./check.js";
import {
  BOTTOM,
  instance,
  instanceName,
  key,
  names,
  not,
  same,
  show,
  type Formula,
  type Quantified,
} from "./formula.js";
import { counterexample, type World } from "./models.js";
import type { Line, ProofDoc, RuleId } from "./model.js";
import { apply, results, type Source } from "./rules.js";

/**
 * Finds the next useful step of a proof, never more than one: Logic helps someone along and leaves
 * the proof to them. It works the way a textbook teaches it: back from the goal, then forward from
 * what is there, and by contradiction when neither helps.
 */
export type Step =
  | {
      do: "write";
      formula: Formula;
      rule: RuleId;
      cites: Cite[];
      /** Subproofs that end first. */
      ends: number;
    }
  | { do: "assume"; formula: Formula; ends: number };

/** Something to prove on the way, and the rule that needs it. */
export interface Aim {
  goal: Formula;
  by: RuleId;
  /** What `by` then gives, or works on. */
  for: Formula;
}

export type Hint =
  /** The line the step comes after, from 1; 0 when there is none yet. */
  | { is: "step"; after: number; goal: Formula; aims: Aim[]; step: Step }
  /** A line that has a formula and no good reason yet. */
  | { is: "reason"; line: number; rule: RuleId; cites: Cite[] }
  | { is: "done" }
  /** There is no proof from here. */
  | {
      is: "impossible";
      world: World;
      /** The line that can't be proved; missing for the conclusion. */
      line?: number;
      /** The argument itself is fine: an assumption leads nowhere. */
      assumption?: number;
    }
  /** Nothing to work on: a premise or the conclusion can't be read. */
  | { is: "unreadable" }
  | { is: "none" };

/** Something known at a place in the proof. */
interface Known {
  formula: Formula;
  line: number;
}
interface Closed {
  assumption: Formula;
  last: Formula;
  from: number;
  to: number;
}
interface State {
  known: Known[];
  closed: Closed[];
  /** What the names in these are is not free to choose. */
  open: Formula[];
  /** The subproofs the place is in, with what each is for. */
  under: { assumption: Formula; goal: Formula }[];
}

const TIME = 250;

/** `until` is when to give up, as a time: with quantifiers there can be a lot to look at. */
export function hint(doc: ProofDoc, until = Infinity): Hint {
  const checked = check(doc);
  const { lines, verdicts, scopes, conclusion } = checked;
  if (!conclusion || lines.some(({ rule, formula }) => rule === "PR" && !formula))
    return { is: "unreadable" };
  if (checked.done) return { is: "done" };
  const finder = new Finder(doc.rules.off, until);

  // A line written ahead, or with a wrong reason, comes first.
  const gap = verdicts.findIndex(
    ({ is }, i) => is !== "good" && lines[i].formula !== null,
  );
  if (gap >= 0) {
    const state = stateAt(checked, gap);
    const goal = lines[gap].formula!;
    const reason = finder.reach(goal, state);
    if (reason)
      return {
        is: "reason",
        line: gap + 1,
        rule: reason.rule,
        cites: reason.cites,
      };
    const against = finder.against(state, goal);
    if (against) return { is: "impossible", world: against, line: gap + 1 };
    const found = finder.next(state, goal, 0);
    return found ? { is: "step", after: gap, goal, ...found } : { is: "none" };
  }

  let last = lines.length - 1;
  while (last >= 0 && !lines[last].text.trim()) last--;
  const starts = last < 0 ? [] : scopes[last];
  const against = finder.against(stateAt(checked, starts[0] ?? last + 1), conclusion);
  if (against) return { is: "impossible", world: against };

  // The goal of each subproof that is still open follows from why it was started.
  const goals: Formula[] = [conclusion];
  const within: State["under"] = [];
  for (const start of starts) {
    const assumption = lines[start].formula!;
    const goal = finder.goalUnder(
      assumption,
      { ...stateAt(checked, start), under: [...within] },
      goals.at(-1)!,
    );
    if (!goal) {
      const world = finder.against(stateAt(checked, last + 1, starts), goals.at(-1)!);
      return world
        ? { is: "impossible", world, assumption: start + 1 }
        : { is: "none" };
    }
    goals.push(goal);
    within.push({ assumption, goal });
  }

  // A subproof that has what it was for can end.
  const ended = starts.length > 0 && same(lines[last].formula!, goals.at(-1)!);
  const ends = ended ? 1 : 0;
  const under = starts.slice(0, starts.length - ends);
  const goal = goals[under.length];
  const state = {
    ...stateAt(checked, last + 1, under),
    under: within.slice(0, under.length),
  };
  const found = finder.next(state, goal, ends);
  return found ? { is: "step", after: last + 1, goal, ...found } : { is: "none" };
}

/** What can be used at a place: a line, or right after the last one in the subproofs `under`. */
function stateAt(checked: Checked, at: number, under?: readonly number[]): State {
  const { lines, verdicts } = checked;
  const scopes = [
    ...checked.scopes.slice(0, at),
    under ? [...under] : (checked.scopes[at] ?? []),
  ];
  // At an assumption, the place is outside the subproof it starts.
  if (!under && lines[at]?.rule === "AS") scopes[at] = scopes[at].slice(0, -1);
  const known: Known[] = [];
  const closed: Closed[] = [];
  for (let i = 0; i < at; i++) {
    const { formula, rule } = lines[i];
    if (!formula || verdicts[i].is !== "good") continue;
    if (canUse(scopes, i, at)) known.push({ formula, line: i + 1 });
    else if (rule === "AS" && canUseSubproof(scopes, i, at)) {
      const end = endOf(checked.scopes, i);
      const last = lines[end];
      if (last.formula && verdicts[end].is === "good" && end < at)
        closed.push({
          assumption: formula,
          last: last.formula,
          from: i + 1,
          to: end + 1,
        });
    }
  }
  const open = openAt(lines, scopes, at).map((i) => lines[i].formula!);
  return { known, closed, open, under: [] };
}

interface Found {
  aims: Aim[];
  step: Step;
}
interface Reached {
  formula: Formula;
  rule: RuleId;
  cites: Cite[];
}

/** A formula that can be reached, and the first line of the way there. */
interface Way {
  formula: Formula;
  first: Reached | null;
}

/** With names to fill in, there can be more to find than anyone would look at. */
const MOST_FOUND = 200;
/** How many goals on the way are looked at for one hint. */
const MOST_TRIES = 200;

class Finder {
  constructor(
    private readonly off: readonly RuleId[],
    private readonly until: number,
  ) {}

  /** How long one search for a world may take. */
  private get time(): number {
    return Math.max(0, Math.min(TIME, this.until - Date.now()));
  }

  private can(rule: RuleId): boolean {
    return !this.off.includes(rule);
  }

  /** A world where what is known is true and the goal isn't. */
  against(state: State, goal: Formula): World | null {
    const all = [
      ...new Map(state.known.map(({ formula }) => [key(formula), formula])).values(),
    ];
    const { world } = counterexample(all, goal, 3, this.time);
    return world;
  }

  private readonly known = new Map<string, boolean>();

  private follows(all: readonly Formula[], goal: Formula): boolean {
    const question = [...new Set(all.map(key))].sort().join("\n") + "\n\n" + key(goal);
    const before = this.known.get(question);
    if (before !== undefined) return before;
    const answer = counterexample(all, goal, 3, this.time).world === null;
    this.known.set(question, answer);
    return answer;
  }

  /** The formula in one step from what is there. */
  reach(goal: Formula, state: State): Reached | null {
    const { known, closed } = state;
    const forms = known.map(({ formula }) => formula);
    const at = (i: number): Cite => ({ line: known[i].line });
    const sub = ({ from, to }: Closed): Cite => ({ from, to });
    const works = (rule: RuleId, sources: Source[]) =>
      this.can(rule) && apply(rule, sources, goal).ok;

    const again = forms.findIndex((own) => same(own, goal));
    if (again >= 0 && this.can("R"))
      return { formula: goal, rule: "R", cites: [at(again)] };
    if (works("equalI", [])) return { formula: goal, rule: "equalI", cites: [] };
    for (const rule of [
      "andE",
      "allE",
      "DNE",
      "CQ",
      "DeM",
      "someI",
      "orI",
      "X",
    ] as const)
      for (let i = 0; i < forms.length; i++)
        if (works(rule, [forms[i]])) return { formula: goal, rule, cites: [at(i)] };
    if (goal.is === "all" && this.can("allI"))
      for (let i = 0; i < forms.length; i++) {
        const name = instanceName(goal, forms[i]);
        if (name === undefined) continue;
        if (name && [...state.open, goal].some((own) => names([own]).includes(name)))
          continue;
        return { formula: goal, rule: "allI", cites: [at(i)] };
      }
    for (const own of closed)
      for (const rule of ["ifI", "notI", "IP"] as const)
        if (works(rule, [[own.assumption, own.last]]))
          return { formula: goal, rule, cites: [sub(own)] };
    for (const rule of ["ifE", "notE", "iffE", "DS", "MT", "andI", "equalE"] as const)
      if (this.can(rule))
        for (let i = 0; i < forms.length; i++)
          for (let j = 0; j < forms.length; j++)
            if ((i !== j || rule === "andI") && works(rule, [forms[i], forms[j]]))
              return { formula: goal, rule, cites: [at(i), at(j)] };
    for (const one of closed) {
      for (const other of closed)
        for (const rule of ["iffI", "LEM"] as const)
          if (
            works(rule, [
              [one.assumption, one.last],
              [other.assumption, other.last],
            ])
          )
            return { formula: goal, rule, cites: [sub(one), sub(other)] };
      if (!same(one.last, goal)) continue;
      for (let i = 0; i < forms.length; i++) {
        const line = forms[i];
        if (line.is === "some" && this.can("someE")) {
          const name = instanceName(line, one.assumption);
          const fixed = [...state.open, line, goal];
          if (
            name !== undefined &&
            !(name && fixed.some((own) => names([own]).includes(name)))
          )
            return { formula: goal, rule: "someE", cites: [at(i), sub(one)] };
        }
        if (line.is === "or")
          for (const other of closed)
            if (
              works("orE", [
                line,
                [one.assumption, one.last],
                [other.assumption, other.last],
              ])
            )
              return {
                formula: goal,
                rule: "orE",
                cites: [at(i), sub(one), sub(other)],
              };
      }
    }
    return null;
  }

  /**
   * Everything that taking formulas apart gives, each with the first line of the way there, or
   * null for what is there already. It stops by itself: each result is a part of what was there.
   */
  private forward(state: State, useful: readonly string[]): Map<string, Way> {
    const found = new Map<string, Way>();
    const lines = new Map<string, number>();
    for (const { formula, line } of state.known) {
      if (!found.has(key(formula))) lines.set(key(formula), line);
      found.set(key(formula), { formula, first: null });
    }
    const add = (rule: RuleId, formula: Formula, ...from: Formula[]) => {
      if (!this.can(rule) || found.has(key(formula)) || found.size > MOST_FOUND) return;
      const before = from
        .map((own) => found.get(key(own))!.first)
        .find((first) => first !== null);
      const cites = from.map((own) => ({ line: lines.get(key(own)) ?? 0 }));
      found.set(key(formula), { formula, first: before ?? { formula, rule, cites } });
    };
    const got = (own: Formula) => found.has(key(own));
    // A map goes on with what is added while it is gone through, but a formula can also need one
    // that comes later.
    for (let count = -1; count !== found.size;) {
      count = found.size;
      for (const { formula: own } of found.values()) {
        if (own.is === "and") {
          add("andE", own.left, own);
          add("andE", own.right, own);
        } else if (own.is === "if") {
          if (got(own.left)) add("ifE", own.right, own, own.left);
          const no = not(own.right);
          if (got(no)) add("MT", not(own.left), own, no);
        } else if (own.is === "iff") {
          if (got(own.left)) add("iffE", own.right, own, own.left);
          if (got(own.right)) add("iffE", own.left, own, own.right);
        } else if (own.is === "or") {
          const [no, neither] = [not(own.left), not(own.right)];
          if (got(no)) add("DS", own.right, own, no);
          if (got(neither)) add("DS", own.left, own, neither);
        } else if (own.is === "all") {
          for (const name of useful) add("allE", instance(own, name), own);
        } else if (own.is === "not") {
          if (got(own.of)) add("notE", BOTTOM, own, own.of);
          const rule = (
            { not: "DNE", and: "DeM", or: "DeM", all: "CQ", some: "CQ" } as const
          )[own.of.is as "not"] as RuleId | undefined;
          if (rule) for (const result of results(rule, [own])) add(rule, result, own);
        }
      }
    }
    return found;
  }

  /** The names worth filling in for ∀: the ones in play, or any when there are none. */
  private inPlay(state: State, goal: Formula): string[] {
    const own = names([...state.known.map(({ formula }) => formula), goal]);
    return own.length ? own : ["a"];
  }

  /** The next step to a goal, with what it is for. */
  next(state: State, goal: Formula, ends: number): Found | null {
    return (
      this.toward(state, goal, ends, [], { goal, left: MOST_TRIES, again: false }) ??
      this.toward(state, goal, ends, [], { goal, left: MOST_TRIES, again: true })
    );
  }

  /**
   * One way to the goal after another, until one has a step that gets somewhere. `start` is the goal
   * of the subproof the step is in; `again` allows what is being tried already.
   */
  private toward(
    state: State,
    goal: Formula,
    ends: number,
    aims: Aim[],
    start: { goal: Formula; left: number; again: boolean },
  ): Found | null {
    if (aims.length > 12 || start.left-- <= 0 || Date.now() > this.until) return null;
    const write = ({ formula, rule, cites }: Reached): Found => ({
      aims,
      step: { do: "write", formula, rule, cites, ends },
    });
    const known = state.known.map(({ formula }) => formula);
    const has = (own: Formula) => known.some((other) => same(own, other));
    // Assuming what is there already, for the same goal as before, only goes round in circles.
    const assume = (formula: Formula, own: Aim): Found | null =>
      (has(formula) && same(own.goal, start.goal)) ||
      (!start.again &&
        state.under.some(
          ({ assumption, goal }) => same(assumption, formula) && same(goal, own.goal),
        ))
        ? null
        : { aims: [...aims, own], step: { do: "assume", formula, ends } };
    const aim = (own: Formula, by: RuleId, target: Formula) =>
      same(own, start.goal) || aims.some((before) => same(before.goal, own))
        ? null
        : this.toward(
            state,
            own,
            ends,
            [...aims, { goal: own, by, for: target }],
            start,
          );

    const reached = this.reach(goal, state);
    if (reached) return write(reached);
    if (has(BOTTOM) && this.can("X"))
      return write({ formula: goal, rule: "X", cites: this.reach(goal, state)!.cites });

    const useful = this.inPlay(state, goal);
    const found = this.forward(state, useful);
    const got = (own: Formula) => found.has(key(own));
    const target = found.get(key(goal)) ?? found.get(key(BOTTOM));
    if (target?.first) return write(target.first);
    if (goal.is === "some" && this.can("someI"))
      for (const { formula, first } of found.values())
        if (first && instanceName(goal, formula) !== undefined) return write(first);

    // Someone who started on cases goes on with them.
    for (const { formula, first } of found.values()) {
      if (formula.is !== "or" || !this.can("orE") || first) continue;
      const cases = [formula.left, formula.right];
      const ended = cases.map((own) =>
        state.closed.filter(({ assumption }) => same(assumption, own)),
      );
      for (const [own, other] of [
        [0, 1],
        [1, 0],
      ])
        for (const { last } of ended[own])
          if (
            !ended[other].some((closed) => same(closed.last, last)) &&
            !got(cases[other]) &&
            !got(last) &&
            this.follows([...known, cases[other]], last)
          ) {
            const step = assume(cases[other], { goal: last, by: "orE", for: formula });
            if (step) return step;
          }
    }

    const split = this.bySplitting(state, goal, found, assume, write);
    if (split && (goal.is === "or" || goal.is === "some")) return split;
    const apart = this.apart(state, goal, useful, assume, aim);
    if (apart ?? split) return apart ?? split;

    // What a conditional needs, when the rest gives that.
    const others = (formula: Formula) => known.filter((own) => !same(own, formula));
    const unsettled = [...found.values()].flatMap(({ formula, first }) =>
      this.needs(formula, got).map((need) => ({
        formula,
        first,
        need,
        given: this.follows(others(formula), need),
      })),
    );
    const work = ({ formula, first, need }: (typeof unsettled)[number]) =>
      first
        ? write(first)
        : aim(
            need,
            formula.is === "not" ? "notE" : formula.is === "iff" ? "iffE" : "ifE",
            formula,
          );
    for (const own of unsettled) {
      const step = own.given && own.formula.is !== "not" ? work(own) : null;
      if (step) return step;
    }

    if (goal.is !== "bottom")
      return this.can("IP")
        ? assume(not(goal), { goal: BOTTOM, by: "IP", for: goal })
        : null;

    // A contradiction is somewhere in here: work out what isn't settled yet, first what is one step
    // away, then what the rest already says, and what holds for everything last.
    const order = (own: (typeof unsettled)[number]) =>
      !own.first && this.reach(own.need, state)
        ? 0
        : own.given
          ? 1
          : own.need.is !== "all"
            ? 2
            : 3;
    for (const own of unsettled
      .map((own) => ({ own, order: order(own) }))
      .sort((one, other) => one.order - other.order)) {
      const step = work(own.own);
      if (step) return step;
    }
    // For all there is left: another thing to fill in.
    for (const { formula, first } of found.values())
      if (first && !has(formula)) return write(first);
    return null;
  }

  /** Back from the goal: what its main sign asks for. */
  private apart(
    state: State,
    goal: Formula,
    useful: readonly string[],
    assume: (formula: Formula, own: Aim) => Found | null,
    aim: (own: Formula, by: RuleId, target: Formula) => Found | null,
  ): Found | null {
    const known = state.known.map(({ formula }) => formula);
    switch (goal.is) {
      case "if":
        return this.can("ifI")
          ? assume(goal.left, { goal: goal.right, by: "ifI", for: goal })
          : null;
      case "not":
        return this.can("notI")
          ? assume(goal.of, { goal: BOTTOM, by: "notI", for: goal })
          : null;
      case "and": {
        if (!this.can("andI")) return null;
        const left = known.some((own) => same(own, goal.left));
        return aim(left ? goal.right : goal.left, "andI", goal);
      }
      case "iff": {
        if (!this.can("iffI")) return null;
        const first = state.closed.some(
          ({ assumption, last }) =>
            same(assumption, goal.left) && same(last, goal.right),
        );
        const [from, to] = first ? [goal.right, goal.left] : [goal.left, goal.right];
        return assume(from, { goal: to, by: "iffI", for: goal });
      }
      case "all":
        return this.can("allI")
          ? aim(instance(goal, freshName([...state.open, goal])), "allI", goal)
          : null;
      case "or":
        if (this.can("orI"))
          for (const own of [goal.left, goal.right]) {
            const step = this.follows(known, own) ? aim(own, "orI", goal) : null;
            if (step) return step;
          }
        return null;
      case "some":
        if (this.can("someI"))
          for (const name of useful) {
            const own = instance(goal, name);
            const step = this.follows(known, own) ? aim(own, "someI", goal) : null;
            if (step) return step;
          }
        return null;
      default:
        return null;
    }
  }

  /** What proving would let a formula be used, as long as it isn't settled. */
  private needs(formula: Formula, got: (own: Formula) => boolean): Formula[] {
    const no = (own: Formula) => got(not(own)) || (own.is === "not" && got(own.of));
    if (formula.is === "if" && this.can("ifE"))
      return got(formula.right) || no(formula.left) ? [] : [formula.left];
    if (formula.is === "iff" && this.can("iffE")) {
      const { left, right } = formula;
      if (got(left) || got(right)) return [];
      if (no(left) && no(right)) return [];
      return no(left) ? [right] : no(right) ? [left] : [left, right];
    }
    if (formula.is !== "not" || !this.can("notE")) return [];
    const own = formula.of;
    switch (own.is) {
      case "and":
        return no(own.left) || no(own.right) ? [] : [own];
      case "or":
        return no(own.left) && no(own.right) ? [] : [own];
      case "if":
        return got(own.left) && no(own.right) ? [] : [own];
      case "iff":
        return (got(own.left) && no(own.right)) || (no(own.left) && got(own.right))
          ? []
          : [own];
      case "not":
      case "some":
      case "all":
        return [own];
      default:
        return [];
    }
  }

  /** Cases for ∨, and a name for what ∃ says there is. */
  private bySplitting(
    state: State,
    goal: Formula,
    found: ReadonlyMap<string, Way>,
    assume: (formula: Formula, own: Aim) => Found | null,
    write: (own: Reached) => Found,
  ): Found | null {
    const got = (own: Formula) => found.has(key(own));
    const useful = names([...found.values()].map(({ formula }) => formula));
    for (const { formula, first } of found.values()) {
      if (formula.is === "some" && this.can("someE")) {
        if (useful.some((name) => got(instance(formula, name)))) continue;
        if (first) return write(first);
        const name = freshName([...state.known.map((own) => own.formula), goal]);
        return assume(instance(formula, name), { goal, by: "someE", for: formula });
      }
      if (formula.is === "or" && this.can("orE")) {
        if (got(formula.left) || got(formula.right)) continue;
        if (first) return write(first);
        const ended = state.closed.some(
          ({ assumption, last }) => same(assumption, formula.left) && same(last, goal),
        );
        return assume(ended ? formula.right : formula.left, {
          goal,
          by: "orE",
          for: formula,
        });
      }
    }
    return null;
  }

  /** What a subproof with this assumption is for, given the goal around it. */
  goalUnder(assumption: Formula, state: State, goal: Formula): Formula | null {
    // Most likely what a hint would start it for.
    const own = this.next(state, goal, 0);
    if (own?.step.do === "assume" && same(own.step.formula, assumption))
      return own.aims.at(-1)!.goal;
    const known = state.known.map(({ formula }) => formula);
    const works = (own: Formula) => this.follows([...known, assumption], own);
    const seen = new Set<string>();
    let level = [goal];
    for (let depth = 0; depth < 8 && level.length; depth++) {
      const next: Formula[] = [];
      for (const own of level) {
        if (seen.has(key(own))) continue;
        seen.add(key(own));
        const inside = this.under(assumption, own, known, state);
        if (inside && works(inside)) return inside;
        next.push(...this.towards(own, known, state));
      }
      level = next;
    }
    return null;
  }

  /** The goal of a subproof that is a step to `goal`, when its assumption fits one. */
  private under(
    assumption: Formula,
    goal: Formula,
    known: readonly Formula[],
    state: State,
  ): Formula | null {
    if (goal.is === "if" && same(goal.left, assumption)) return goal.right;
    if (goal.is === "not" && same(goal.of, assumption)) return BOTTOM;
    if (goal.is === "iff") {
      if (same(goal.left, assumption)) return goal.right;
      if (same(goal.right, assumption)) return goal.left;
    }
    if (goal.is !== "bottom" && this.can("IP") && same(not(goal), assumption))
      return BOTTOM;
    // Cases and names are only for what isn't known yet.
    const has = (own: Formula) => known.some((other) => same(own, other));
    if (has(assumption)) return null;
    for (const own of known) {
      if (own.is === "or" && this.can("orE") && !has(own.left) && !has(own.right)) {
        const other = same(own.left, assumption)
          ? own.right
          : same(own.right, assumption)
            ? own.left
            : null;
        if (!other) continue;
        const before = state.closed.find((closed) => same(closed.assumption, other));
        return before && this.follows([...known, assumption], before.last)
          ? before.last
          : goal;
      }
      if (own.is === "some" && this.can("someE")) {
        const name = instanceName(own, assumption);
        if (name === undefined) continue;
        if (!name || !names([...known, goal]).includes(name)) return goal;
      }
    }
    return null;
  }

  /** Goals on the way to another. */
  private towards(goal: Formula, known: readonly Formula[], state: State): Formula[] {
    const own: Formula[] =
      goal.is === "and" || goal.is === "or"
        ? [goal.left, goal.right]
        : goal.is === "all"
          ? [instance(goal, freshName([...state.open, goal]))]
          : goal.is === "some"
            ? names([...known, goal]).map((name) => instance(goal as Quantified, name))
            : [];
    const used = known.flatMap((formula): Formula[] =>
      formula.is === "if"
        ? [formula.left]
        : formula.is === "iff"
          ? [formula.left, formula.right]
          : formula.is === "not" && goal.is === "bottom"
            ? [formula.of]
            : [],
    );
    return [...own, ...used];
  }
}

/**
 * A whole proof of an argument, by doing what each hint says, or null when that gets nowhere in
 * time. For an answer to show someone afterwards: to help with a proof there is `hint`.
 */
export function prove(
  doc: ProofDoc,
  { most = 60, time = 1_000 }: { most?: number; time?: number } = {},
): ProofDoc | null {
  const until = Date.now() + time;
  let own = { ...doc, lines: [] as Line[] };
  while (own.lines.length < most && Date.now() < until) {
    const found = hint(own, until);
    if (found.is === "done") return own;
    if (found.is !== "step") return null;
    own = { ...own, lines: [...own.lines, lineOf(found.step, own)] };
  }
  return null;
}

/** The line a step adds under the last one. */
export function lineOf(step: Step, doc: ProofDoc): Line {
  const depth = (doc.lines.at(-1)?.depth ?? 0) - step.ends;
  return step.do === "assume"
    ? { depth: depth + 1, text: show(step.formula), rule: "AS", cites: "" }
    : {
        depth,
        text: show(step.formula),
        rule: step.rule,
        cites: writeCites(step.cites),
      };
}

/** The first name that isn't in any of these. */
export function freshName(formulas: readonly Formula[]): string {
  const used = names(formulas);
  const letters = [..."abcdefghijklmnopqr"];
  return (
    letters.find((own) => !used.includes(own)) ??
    letters.map((own) => `${own}₁`).find((own) => !used.includes(own)) ??
    "a₂"
  );
}
