import { useRef, useState, type ComponentType } from "react";
import type { Editor as TiptapEditor } from "@tiptap/core";
import {
  AtSign,
  Bold,
  Camera,
  ChevronRight,
  Heading,
  Image as ImageIcon,
  Italic,
  KeyboardOff,
  Link,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Pencil,
  Quote,
  SquareMenu,
  Type,
  Undo2,
  type LucideProps,
} from "lucide-react";
import { KeyboardBar, KeyboardButton, Sheet } from "@scholarkit/mobile";
import { BLOCKS, type BlockItem } from "@scholarkit/editor/editor/blocks";
import {
  runBlock,
  startMention,
  toggleBlock,
  useEditorFocus,
  useFieldFocus,
} from "@scholarkit/editor/lib/editor-focus";
import { t } from "@scholarkit/i18n";

/** A tile in Add a block: one of the editor's blocks, or a photo from the library or camera. */
interface Tile {
  id: string;
  label: string;
  icon: ComponentType<LucideProps>;
}

function tiles(): Tile[] {
  const title = (id: string) =>
    BLOCKS.find((item: BlockItem) => item.id === id)?.title ?? id;
  return [
    { id: "text", label: title("text"), icon: Type },
    { id: "heading-1", label: t("Heading"), icon: Heading },
    { id: "bulleted-list", label: title("bulleted-list"), icon: List },
    { id: "numbered-list", label: title("numbered-list"), icon: ListOrdered },
    { id: "to-do", label: title("to-do"), icon: ListTodo },
    { id: "quote", label: title("quote"), icon: Quote },
    { id: "callout", label: title("callout"), icon: SquareMenu },
    { id: "toggle", label: title("toggle"), icon: ChevronRight },
    { id: "divider", label: title("divider"), icon: Minus },
    { id: "photo", label: t("Photo"), icon: ImageIcon },
    { id: "camera", label: t("Camera"), icon: Camera },
    { id: "citation", label: title("citation"), icon: AtSign },
  ];
}

/**
 * What a phone writes with (mocks 8 and 9): a bar on top of the keyboard with Add a block,
 * bold, italic, lists, to-dos, citations, links to pages, undo and Hide the keyboard; and the
 * Add a block sheet, with photos from the library or the camera. In a field of a block, such as
 * a learning goal, only Undo and Hide the keyboard apply.
 */
export function WritingBar({
  editor,
  canAddPhotos,
  onPhotos,
}: {
  editor: TiptapEditor | null;
  /** Whether photos can go in this project now: false offline and while it is read only. */
  canAddPhotos: boolean;
  /** Adds the photos picked, at a place in the page. */
  onPhotos: (files: File[], at: number) => void;
}) {
  const focused = useEditorFocus(editor);
  const inField = useFieldFocus(editor);
  const [adding, setAdding] = useState(false);
  const library = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  // Where the caret was when the sheet opened: blocks and photos go there.
  const at = useRef(0);

  if (!editor) return null;

  const openAdd = () => {
    at.current = editor.state.selection.from;
    // The keyboard goes down for the sheet.
    editor.commands.blur();
    setAdding(true);
  };

  const pick = (tile: Tile) => {
    if (tile.id === "photo" || tile.id === "camera") {
      // The picker opens from the tap itself, or the web view refuses it.
      const input = (tile.id === "camera" ? camera : library).current;
      if (input) {
        input.value = "";
        input.click();
      }
      setAdding(false);
      return;
    }
    setAdding(false);
    requestAnimationFrame(() => {
      editor.chain().focus().setTextSelection(at.current).run();
      runBlock(editor, tile.id);
    });
  };

  const picked = (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    if (files.length) onPhotos(files, at.current);
  };

  return (
    <>
      <KeyboardBar open={(focused || inField) && !adding} label={t("Formatting")}>
        {!inField && (
          <>
            <KeyboardButton label={t("Add a block")} onPress={openAdd}>
              <Type aria-hidden />
            </KeyboardButton>
            <KeyboardButton
              label={t("Bold")}
              pressed={editor.isActive("bold")}
              onPress={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold aria-hidden />
            </KeyboardButton>
            <KeyboardButton
              label={t("Italic")}
              pressed={editor.isActive("italic")}
              onPress={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic aria-hidden />
            </KeyboardButton>
            <KeyboardButton
              label={t("Bulleted list")}
              pressed={editor.isActive("bulletList")}
              onPress={() => toggleBlock(editor, "bulleted-list")}
            >
              <List aria-hidden />
            </KeyboardButton>
            <KeyboardButton
              label={t("To-do list")}
              pressed={editor.isActive("taskList")}
              onPress={() => toggleBlock(editor, "to-do")}
            >
              <ListTodo aria-hidden />
            </KeyboardButton>
            <KeyboardButton
              label={t("Cite a work")}
              onPress={() => startMention(editor, "citation")}
            >
              <AtSign aria-hidden />
            </KeyboardButton>
            <KeyboardButton
              label={t("Link to a page")}
              onPress={() => startMention(editor, "page-link")}
            >
              <Link aria-hidden />
            </KeyboardButton>
          </>
        )}
        <KeyboardButton
          label={t("Undo")}
          onPress={() =>
            // In a field, the focus stays there.
            inField ? editor.commands.undo() : editor.chain().focus().undo().run()
          }
        >
          <Undo2 aria-hidden />
        </KeyboardButton>
        <KeyboardButton
          label={t("Hide the keyboard")}
          onPress={() =>
            inField
              ? (document.activeElement as HTMLElement | null)?.blur()
              : editor.commands.blur()
          }
        >
          <KeyboardOff aria-hidden />
        </KeyboardButton>
      </KeyboardBar>

      {adding && (
        <Sheet title={t("Add a block")} onClose={() => setAdding(false)}>
          <div className="cursive-phone-tiles">
            {tiles()
              .filter(
                (tile) => canAddPhotos || (tile.id !== "photo" && tile.id !== "camera"),
              )
              .map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  className="cursive-phone-tile"
                  onClick={() => pick(tile)}
                >
                  <tile.icon aria-hidden />
                  <span>{tile.label}</span>
                </button>
              ))}
          </div>
          <p className="cursive-phone-tiles-note">
            <Pencil aria-hidden />
            {t(
              "Slides, quizzes, maps, tables, databases and posters show on the phone. You edit them on a computer or in the browser.",
            )}
          </p>
        </Sheet>
      )}

      <input
        ref={library}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => picked(event.currentTarget)}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(event) => picked(event.currentTarget)}
      />
    </>
  );
}
