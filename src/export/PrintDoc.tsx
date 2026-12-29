import type { AnyExtension, Node as TiptapNode } from "@tiptap/core";
import {
  EditorContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { useState } from "react";
import { DatabasePrint } from "@scholarkit/editor/components/DatabasePrint";
import { Footnotes } from "@scholarkit/editor/components/Footnotes";
import { withPageViews } from "@scholarkit/editor/components/MediaViews";
import { withReferenceViews } from "@scholarkit/editor/components/ReferenceViews";
import { points } from "@scholarkit/editor/components/TutorialViews";
import { documentExtensions } from "@scholarkit/editor/editor/extensions";
import { inlineNumberedNotes } from "@scholarkit/editor/editor/footnote";
import { ArgumentForm } from "@scholarkit/editor/components/ArgumentMap";
import { readDatabaseBlock } from "@scholarkit/editor/lib/database";
import { chosenSites, readSitesBlock } from "@scholarkit/editor/lib/sites-block";
import { useWorkspace } from "@scholarkit/editor/lib/workspace";
import {
  readAssignment,
  readBlanks,
  readCompare,
  readExercise,
  readFlashcards,
  readGoals,
  readOrder,
  readQuiz,
  readTerms,
  readVideo,
  splitBlanks,
  type TutorialKind,
} from "@scholarkit/editor/tutorial/blocks";

const sourceOf = (props: ReactNodeViewProps) => props.node.attrs.source as string;

/**
 * The tutorial blocks on paper: what a reader of the published page
 * sees before answering. Answers, hints and explanations stay out, so
 * the PDF works as a handout.
 */
function Block({
  of,
  kind,
  note,
  children,
}: {
  /** The block's node, named for the course export, which reads its YAML from here. */
  of: ReactNodeViewProps;
  kind: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <NodeViewWrapper
      className="print-block"
      data-tutorial={of.node.type.name}
      data-tutorial-source={sourceOf(of)}
    >
      <p className="print-block-kind">
        {kind}
        {note && <span>{note}</span>}
      </p>
      {children}
    </NodeViewWrapper>
  );
}

/**
 * Items in another order than they were written in, the same one each
 * time: the written order is the answer.
 */
export function mixed<T>(items: T[]): T[] {
  if (items.length < 2) return items;
  const half = Math.ceil(items.length / 2);
  const out: T[] = [];
  for (let i = 0; i < half; i++) {
    if (half + i < items.length) out.push(items[half + i]);
    out.push(items[i]);
  }
  return out;
}

function QuizPrint(props: ReactNodeViewProps) {
  const quiz = readQuiz(sourceOf(props));
  if (!quiz) return <NodeViewWrapper />;
  const many = quiz.answer.length > 1;
  return (
    <Block of={props} kind="Quiz" note={points(quiz.points)}>
      <p className="print-block-title">{quiz.question}</p>
      <ul className="print-options">
        {quiz.options.map((option, index) => (
          <li key={index}>
            <span className={many ? "print-box" : "print-box print-round"} />
            {option}
          </li>
        ))}
      </ul>
      {many && <p className="print-block-hint">More than one answer is correct.</p>}
    </Block>
  );
}

function AssignmentPrint(props: ReactNodeViewProps) {
  const assignment = readAssignment(sourceOf(props));
  if (!assignment) return <NodeViewWrapper />;
  const due = assignment.due
    ? new Date(`${assignment.due}T00:00:00`).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "";
  return (
    <Block
      of={props}
      kind="Assignment"
      note={[points(assignment.points), due && `Due ${due}`]
        .filter(Boolean)
        .join(" · ")}
    >
      <p className="print-block-title">{assignment.title}</p>
      <PrintDoc markdown={assignment.instructions} />
      {assignment.rubric.length > 0 && (
        <table className="print-rubric">
          <tbody>
            {assignment.rubric.map((row, index) => (
              <tr key={index}>
                <td>{row.criterion}</td>
                <td>{points(row.points)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Block>
  );
}

function GoalsPrint(props: ReactNodeViewProps) {
  const goals = readGoals(sourceOf(props));
  return (
    <Block of={props} kind="Learning goals">
      <ul>
        {goals?.items.filter(Boolean).map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </Block>
  );
}

function TermsPrint(props: ReactNodeViewProps) {
  const terms = readTerms(sourceOf(props));
  return (
    <Block of={props} kind="Key terms">
      <dl className="print-terms">
        {terms?.terms.map((term, index) => (
          <div key={index}>
            <dt>{term.term}</dt>
            <dd>{term.definition}</dd>
          </div>
        ))}
      </dl>
    </Block>
  );
}

function VideoPrint(props: ReactNodeViewProps) {
  const video = readVideo(sourceOf(props));
  if (!video?.url) return <NodeViewWrapper />;
  return (
    <Block of={props} kind="Video">
      {video.title && <p className="print-block-title">{video.title}</p>}
      <p>
        <a href={video.url}>{video.url}</a>
      </p>
    </Block>
  );
}

function ComparePrint(props: ReactNodeViewProps) {
  const compare = readCompare(sourceOf(props));
  return (
    <Block of={props} kind="Before and after">
      <div className="print-pair">
        <div>
          <p className="print-block-hint">Before</p>
          <PrintDoc markdown={compare?.before ?? ""} />
        </div>
        <div>
          <p className="print-block-hint">After</p>
          <PrintDoc markdown={compare?.after ?? ""} />
        </div>
      </div>
    </Block>
  );
}

function BlanksPrint(props: ReactNodeViewProps) {
  const blanks = readBlanks(sourceOf(props));
  const { parts } = splitBlanks(blanks?.text ?? "");
  return (
    <Block of={props} kind="Fill in the blanks">
      <p className="print-blanks">
        {parts.map((text, index) => (
          <span key={index}>
            {index > 0 && <span className="print-gap" />}
            {text}
          </span>
        ))}
      </p>
    </Block>
  );
}

function OrderPrint(props: ReactNodeViewProps) {
  const order = readOrder(sourceOf(props));
  return (
    <Block of={props} kind="Put in order">
      {order?.prompt && <p className="print-block-title">{order.prompt}</p>}
      <ul className="print-options">
        {mixed(order?.items.filter(Boolean) ?? []).map((item, index) => (
          <li key={index}>
            <span className="print-box" />
            {item}
          </li>
        ))}
      </ul>
    </Block>
  );
}

function ExercisePrint(props: ReactNodeViewProps) {
  const exercise = readExercise(sourceOf(props));
  return (
    <Block of={props} kind="Exercise">
      <PrintDoc markdown={exercise?.prompt ?? ""} />
    </Block>
  );
}

function FlashcardsPrint(props: ReactNodeViewProps) {
  const cards = readFlashcards(sourceOf(props));
  return (
    <Block of={props} kind="Flashcards">
      <dl className="print-terms">
        {cards?.cards.map((card, index) => (
          <div key={index}>
            <dt>{card.front}</dt>
            <dd>{card.back}</dd>
          </div>
        ))}
      </dl>
    </Block>
  );
}

const VIEWS: Record<TutorialKind, React.ComponentType<ReactNodeViewProps>> = {
  quiz: QuizPrint,
  assignment: AssignmentPrint,
  goals: GoalsPrint,
  terms: TermsPrint,
  video: VideoPrint,
  compare: ComparePrint,
  blanks: BlanksPrint,
  order: OrderPrint,
  exercise: ExercisePrint,
  flashcards: FlashcardsPrint,
};

/** A ```database block on paper: the view it names, from the project's pages. */
function DatabaseBlockPrint(props: ReactNodeViewProps) {
  const block = readDatabaseBlock(props.node.textContent);
  return (
    <NodeViewWrapper className="print-db-block">
      {block && <DatabasePrint source={block.source} view={block.view} />}
    </NodeViewWrapper>
  );
}

/** An argument map on paper: its standard form, which flows from page to page. */
function ArgumentBlockPrint(props: ReactNodeViewProps) {
  return (
    <NodeViewWrapper className="print-argument-block">
      <ArgumentForm source={props.node.textContent} />
    </NodeViewWrapper>
  );
}

/** A ```sites block on paper: the sites below, as links. */
function SitesBlockPrint(props: ReactNodeViewProps) {
  const below = useWorkspace().sites?.last() ?? [];
  const rows = chosenSites(readSitesBlock(props.node.textContent), below).filter(
    (row) => !row.hidden,
  );
  return (
    <NodeViewWrapper>
      {rows.length > 0 && (
        <ul>
          {rows.map(({ site, line }) => (
            <li key={site.slug}>
              <a href={site.url}>{site.title}</a>
              {line && `: ${line}`}
            </li>
          ))}
        </ul>
      )}
    </NodeViewWrapper>
  );
}

/** Code blocks as the document has them, database blocks as their view, maps in standard form. */
const codePrint = (extension: TiptapNode) =>
  extension.extend({
    addNodeView() {
      const database = ReactNodeViewRenderer(DatabaseBlockPrint);
      const argument = ReactNodeViewRenderer(ArgumentBlockPrint);
      const sites = ReactNodeViewRenderer(SitesBlockPrint);
      return (props) => {
        const language = props.node.attrs.language as string | null;
        const print =
          language === "database"
            ? database
            : language === "argdown"
              ? argument
              : language === "sites"
                ? sites
                : null;
        if (print) {
          // The view stands for the block: its text stays out of the page.
          const view = print(props);
          if ("contentDOM" in view && view.contentDOM) view.contentDOM.remove();
          return view;
        }
        const dom = document.createElement("pre");
        const code = document.createElement("code");
        if (language) code.className = `language-${language}`;
        dom.append(code);
        return { dom, contentDOM: code };
      };
    },
  });

const printExtensions = (): AnyExtension[] =>
  withPageViews(withReferenceViews(documentExtensions())).map((extension) => {
    if (extension.name === "codeBlock" && extension.type === "node")
      return codePrint(extension as TiptapNode);
    const view = VIEWS[extension.name as TutorialKind] as
      React.ComponentType<ReactNodeViewProps> | undefined;
    if (!view || extension.type !== "node") return extension;
    return (extension as TiptapNode).extend({
      addNodeView() {
        return ReactNodeViewRenderer(view);
      },
    });
  });

/** A page's blocks as they go on paper: not editable, tutorial blocks as handouts. */
export function PrintDoc({ markdown }: { markdown: string }) {
  const [extensions] = useState(printExtensions);
  const editor = useEditor({
    extensions,
    content: inlineNumberedNotes(markdown),
    contentType: "markdown",
    editable: false,
    editorProps: { attributes: { class: "doc" } },
  });
  return (
    <>
      <EditorContent editor={editor} />
      <Footnotes editor={editor} />
    </>
  );
}
