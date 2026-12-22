import { useEffect, useMemo, useState } from "react";
import type { SendTurn } from "@scholarkit/assistant";
import type { Usage } from "@scholarkit/editor/lib/account";
import type { MemoryHere } from "@scholarkit/editor/lib/memory";
import { readPage, writePage } from "@scholarkit/editor/lib/page-file";
import { lookUp, paperSearch } from "@scholarkit/editor/references/lookup";
import { addToFence } from "@scholarkit/editor/references/reference";
import type { AccountServer } from "@scholarkit/editor/lib/account";
import { AnswerFoot } from "@scholarkit/mobile";
import { t } from "@scholarkit/i18n";
import { CursiveChat, useChat, type ChatHost } from "@/lib/assistant/chat";
import { NO_ASSISTANT, OUR_MODEL } from "@/lib/assistant/providers";
import { replaceIn, type CursiveCard } from "@/lib/assistant/tools";
import type { Project } from "@/lib/project";
import { AssistantPhone, sourceInfo, type SourceInfo } from "../Assistant";

/** The assistant on our model, with the month's use: there with an account. */
export interface PhoneAssistant {
  turn: SendTurn;
  usage: () => Promise<Usage | null>;
  memory?: MemoryHere;
}

/**
 * The assistant's conversation in a project on the phone: one while the project is open, kept as
 * the tabs change. Its cards change the project's pages as they are now.
 */
export function usePhoneChat({
  assistant,
  current,
  write,
}: {
  assistant?: PhoneAssistant;
  /** The project now. */
  current: () => Project | null;
  /** Writes a page: shown at once, saved in the store. */
  write: (path: string, source: string) => void;
}): CursiveChat {
  const signedIn = Boolean(assistant);
  const [chat] = useState(
    () => new CursiveChat({ papers: signedIn, lookUp: signedIn }),
  );
  useEffect(() => {
    /** Changes a page's Markdown, as a change from elsewhere would. */
    const changePage = (path: string, change: (markdown: string) => string) => {
      const source = current()?.pages[path];
      if (source === undefined) throw new Error(t("The page is gone."));
      const page = readPage(source);
      write(path, writePage({ ...page, markdown: change(page.markdown) }));
    };
    const host: ChatHost = {
      pages: () => current()?.pages ?? {},
      searchPapers: (q) => {
        const search = paperSearch();
        if (!search)
          throw new Error(t("Sign in to your Scholarkit account to find papers."));
        return search.search(q);
      },
      lookUp: (kind, id) => lookUp({ kind, id }, []),
      send: () => assistant?.turn ?? null,
      ours: () => true,
      // Ask is a tab of its own: no page is open next to it.
      openPage: () => null,
      applyEdit: async (card) =>
        changePage(card.path, (markdown) =>
          markdown === card.before
            ? card.after
            : replaceIn(markdown, card.replacements),
        ),
      fixReference: async (card) =>
        changePage(card.path, (markdown) => {
          const fixed = addToFence(markdown, card.fixed);
          if (fixed === null) throw new Error(t("This page has no reference list."));
          return fixed;
        }),
      cite: () =>
        Promise.reject(
          new Error(t("Cite it from the page: type @ there and search for the paper.")),
        ),
      usage: assistant?.usage,
      memory: () => assistant?.memory ?? null,
    };
    chat.setHost(host);
  }, [chat, assistant, current, write]);
  return chat;
}

/** Where the answers come from on the phone: our model, with the plan's month. */
function phoneSource(chat: CursiveChat, signedIn: boolean): SourceInfo {
  if (!signedIn)
    return {
      label: OUR_MODEL,
      usage: null,
      blocked: t("Sign in to your Scholarkit account to ask about your pages."),
    };
  // There are no models of your own on the phone: only the plan's line.
  const info = sourceInfo(
    { ...NO_ASSISTANT, source: "scholarkit" },
    true,
    chat.state.usage,
    false,
  );
  return info.plus
    ? { ...info, blocked: t("The assistant on our model comes with Plus.") }
    : info;
}

/** Ask (the third tab, mock 11): ask about the project's pages. */
export function PhoneAsk({
  chat,
  signedIn,
  onOpenQuote,
  server,
}: {
  chat: CursiveChat;
  signedIn: boolean;
  /** Opens the page a checked quote is in. */
  onOpenQuote: (card: Extract<CursiveCard, { type: "quote" }>) => void;
  /** Takes a report of an answer. */
  server?: Pick<AccountServer, "report">;
}) {
  const state = useChat(chat);
  const source = useMemo(
    () => phoneSource(chat, signedIn),
    // The usage is in the chat's state: a new state, a new line.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chat, signedIn, state.usage],
  );
  return (
    <AssistantPhone
      chat={chat}
      source={source}
      onOpenQuote={onOpenQuote}
      renderFoot={
        server &&
        ((answer, question) => (
          <AnswerFoot
            app="cursive"
            question={question}
            answer={answer}
            server={server}
          />
        ))
      }
    />
  );
}
