import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  chatRecordId,
  isWebCitation,
  type Chat,
  type ChatAnswerSources,
  type ChatAnswerSection,
  type ChatSource,
  type ChatSourceKind,
  type OverviewId,
  type ProjectId,
  type TopicId,
  isParagraphCitation,
} from "@overview/domain";
import { createFetchChatApi, type ChatApi } from "@overview/sync";
import { useAnalytics } from "../analytics/AnalyticsContext.js";
import { usePlan } from "../plus/usePlan.js";
import { useSync } from "../sync/SyncContext.js";
import { libraryAccountIdOf } from "../sync/types/SyncConnection.js";
import { useKnownApiUrl } from "../sync/useKnownApiUrl.js";
import { useSyncConnection } from "../sync/useSyncConnection.js";
import { chatKeys } from "./chatKeys.js";
import { chatWaitOf, type ChatWait } from "./util/chatWaitOf.js";
import { webProgressOf, withPagesRead, type WebProgress } from "./util/webProgress.js";
import { withAnswer } from "./util/withAnswer.js";

export interface AskExtras {
  pins: { overviews: OverviewId[]; projects: ProjectId[]; topics: TopicId[] };
  setAside: OverviewId[];
  searchLibrary: boolean;
  answersFrom: ChatAnswerSources;
}

export const NO_EXTRAS: AskExtras = {
  pins: { overviews: [], projects: [], topics: [] },
  setAside: [],
  searchLibrary: true,
  answersFrom: "source",
};

export type AskState =
  | { status: "idle" }
  | {
      status: "answering";
      conversationId: string;
      question: string;
      text: string;
      sources: { pinned: ChatSource[]; found: ChatSource[] } | null;
      sections: ChatAnswerSection[];
      answersFrom: ChatAnswerSources;
      web: WebProgress | null;
    }
  | { status: "stopped"; conversationId: string; question: string; text: string; answersFrom: ChatAnswerSources }
  | { status: "failed"; conversationId: string; question: string; answersFrom: ChatAnswerSources }
  | { status: "waiting"; conversationId: string; question: string; wait: ChatWait };

export type AskedFrom = "question" | "typed";

const IDLE: AskState = { status: "idle" };

// The stored answer, sync and waits: docs/features/chats.md, "Asking".
export const useAskQuestion = (overviewId: OverviewId, about: ChatSourceKind, api?: ChatApi) => {
  const apiUrl = useKnownApiUrl();
  const { connection } = useSyncConnection();
  const { syncNow } = useSync();
  const analytics = useAnalytics();
  const { plan } = usePlan();
  const queryClient = useQueryClient();
  const [state, setState] = useState<AskState>(IDLE);
  const inFlight = useRef<AbortController | null>(null);
  const accountId = libraryAccountIdOf(connection);

  useEffect(() => () => inFlight.current?.abort(), []);

  const ask = useCallback(
    async (conversationId: string, question: string, from: AskedFrom, extras: AskExtras = NO_EXTRAS) => {
      const chatApi = api ?? (apiUrl === null ? null : createFetchChatApi({ baseUrl: apiUrl, token: connection.token }));
      if (chatApi === null || inFlight.current !== null) {
        return;
      }
      const controller = new AbortController();
      inFlight.current = controller;
      const chatId = chatRecordId(overviewId, conversationId);
      const known = queryClient.getQueryData<Chat[]>(chatKeys.list(overviewId)) ?? [];
      analytics.reader.chat.asked({
        overviewId,
        from,
        newConversation: !known.some((chat) => chat.id === chatId),
        pinnedOverviews: extras.pins.overviews.length,
        pinnedProjects: extras.pins.projects.length,
        pinnedTopics: extras.pins.topics.length,
        setAside: extras.setAside.length,
        searchLibrary: extras.searchLibrary,
        answersFrom: extras.answersFrom,
        plan,
      });
      const { answersFrom } = extras;
      setState({
        status: "answering",
        conversationId,
        question,
        text: "",
        sources: null,
        sections: [],
        answersFrom,
        web: webProgressOf(answersFrom),
      });
      try {
        const outcome = await chatApi.ask(
          overviewId,
          {
            conversationId,
            text: question,
            pins: extras.pins,
            setAside: extras.setAside,
            searchLibrary: extras.searchLibrary,
            answersFrom,
          },
          (piece) => setState((current) => (current.status === "answering" ? { ...current, text: current.text + piece } : current)),
          controller.signal,
          (event) =>
            setState((current) => {
              if (current.status !== "answering") {
                return current;
              }
              if (event.type === "sources") {
                analytics.reader.chat.sourcesAdded({ overviewId, pinned: event.pinned.length, found: event.found.length });
                return { ...current, sources: { pinned: event.pinned, found: event.found } };
              }
              if (event.type === "section") {
                return { ...current, sections: [...current.sections, event.section] };
              }
              if (event.type === "reading") {
                return { ...current, web: withPagesRead(current.web, event.pages) };
              }
              return current;
            }),
        );
        if (outcome.type === "failed") {
          analytics.reader.chat.answerFailed({ overviewId, answersFrom });
          setState({ status: "failed", conversationId, question, answersFrom });
          return;
        }
        queryClient.setQueryData<Chat[]>(chatKeys.list(overviewId), (current) =>
          withAnswer(current ?? [], { overviewId }, outcome.chatId, outcome.messages),
        );
        void queryClient.invalidateQueries({ queryKey: chatKeys.asked() });
        const answer = outcome.messages.find((message) => message.from === "answer");
        if (answer !== undefined && answer.from === "answer") {
          analytics.reader.chat.answered({
            overviewId,
            about,
            inSource: answer.inSource,
            sourceCitations: answer.citations.filter((citation) => "startMs" in citation || isParagraphCitation(citation)).length,
            overviewCitations: answer.citations.filter((citation) => "part" in citation).length,
            conversationCitations: answer.citations.filter((citation) => "chatId" in citation).length,
            otherOverviewCitations: answer.citations.filter((citation) => "overviewId" in citation).length,
            answersFrom,
            webCitations: answer.citations.filter(isWebCitation).length,
            webUnavailable: answer.webUnavailable === true,
            plan,
          });
        }
        void queryClient.invalidateQueries({ queryKey: chatKeys.usage(accountId) });
        syncNow();
        setState(IDLE);
      } catch (error) {
        if (controller.signal.aborted) {
          setState((current) =>
            current.status === "answering" ? { status: "stopped", conversationId, question, text: current.text, answersFrom } : current,
          );
          return;
        }
        const wait = chatWaitOf(error);
        if (wait === null) {
          analytics.reader.chat.answerFailed({ overviewId, answersFrom });
          setState({ status: "failed", conversationId, question, answersFrom });
          return;
        }
        if (wait.kind !== "noSource") {
          analytics.reader.chat.waited({ overviewId, about, wait: wait.kind });
        }
        setState({ status: "waiting", conversationId, question, wait });
      } finally {
        if (inFlight.current === controller) {
          inFlight.current = null;
        }
      }
    },
    [api, apiUrl, connection.token, overviewId, about, queryClient, analytics, plan, accountId, syncNow],
  );

  const stop = useCallback(() => inFlight.current?.abort(), []);
  const dismiss = useCallback(() => setState(IDLE), []);

  return { state, ask, stop, dismiss };
};
