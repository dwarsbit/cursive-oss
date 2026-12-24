import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { placeBeside } from "./place";

/** Long enough to cross a list without cards. */
const WAIT = 250;
/** Someone who goes from one row to the next is looking at the cards: no new wait. */
const NEXT = 300;

let lastOpen = -Infinity;

/**
 * Shows a preview beside a button, when a mouse points at it or the keyboard gets to it.
 *
 * The card is a picture of what the button's own name says, so it isn't read out and takes
 * no clicks. Touch opens no card: a tap does what the button does.
 */
export function PreviewCard({
  preview,
  className = "",
  children,
}: {
  /** Draws what is in the card; only called once it opens. */
  preview: () => ReactNode;
  /** For what the preview needs of the styles around the button, as the card is not in there. */
  className?: string;
  /** One button. */
  children: ReactElement;
}) {
  const own = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const [open, setOpen] = useState<false | "at once" | "slowly">(false);

  const close = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      lastOpen = performance.now();
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span
      ref={own}
      style={{ display: "contents" }}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === "touch") return;
        window.clearTimeout(timer.current);
        if (performance.now() - lastOpen < NEXT) setOpen("at once");
        else timer.current = window.setTimeout(() => setOpen("slowly"), WAIT);
      }}
      onPointerLeave={close}
      onFocus={({ target }) => {
        // Not for a click, which gives the focus too.
        if (target.matches(":focus-visible")) setOpen("at once");
      }}
      onBlur={close}
      onClick={close}
    >
      {children}
      {open && (
        <Card
          row={() => own.current!.firstElementChild!}
          fades={open === "slowly"}
          className={className}
        >
          {preview()}
        </Card>
      )}
    </span>
  );
}

function Card({
  row,
  fades,
  className,
  children,
}: {
  row: () => Element;
  fades: boolean;
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Over an open dialog, only what is in it shows.
  const [host] = useState(() => row().closest("dialog") ?? document.body);
  useLayoutEffect(() => {
    const place = () => {
      const card = ref.current!;
      const { left, top } = placeBeside(
        row().getBoundingClientRect(),
        { width: card.offsetWidth, height: card.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      );
      card.style.left = `${left}px`;
      card.style.top = `${top}px`;
    };
    place();
    // The keyboard can bring a row into view, which moves it.
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  });
  return createPortal(
    <div
      ref={ref}
      className={`sk-preview-card ${className}`}
      data-fades={fades || undefined}
      aria-hidden
    >
      {children}
    </div>,
    host,
  );
}
