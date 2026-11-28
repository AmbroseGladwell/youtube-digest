import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { apiLogLines, type ArticleRead } from "@overview/domain";
import { fetchedArticle } from "../articles/fetchedArticle.js";
import { feedLinksInPage } from "../feeds/feedLinksInPage.js";
import type { FetchedPage } from "../articles/fetchArticlePage.js";
import { parseOrThrow } from "../http/parseOrThrow.js";
import { rateLimitHook } from "../rateLimit/rateLimitHook.js";
import { rateLimits } from "../rateLimit/rateLimits.js";
import type { TrialsRepository } from "../usage/TrialsRepository.js";
import { reserveTrialRead } from "../usage/reserveTrialRead.js";

const Body = z.object({ url: z.url() });

export interface ArticleRoutesOptions {
  fetchPage: (url: string) => Promise<FetchedPage>;
  trials: TrialsRepository;
  clock: () => Date;
}

const withFeedOf = (read: ArticleRead, page: FetchedPage): ArticleRead =>
  read.status === "read" && page.status === "page"
    ? { ...read, article: { ...read.article, feedUrl: feedLinksInPage(page.html, page.url)[0]?.url ?? null } }
    : read;

// Why the link never reaches a log: docs/features/pasted-article-links.md, "Being an honest visitor".
export const articleRoutes = (app: FastifyInstance, { fetchPage, trials, clock }: ArticleRoutesOptions): void => {
  app.post(
    "/articles/read",
    {
      config: { optionalSession: true },
      preHandler: rateLimitHook(rateLimits.articleReadPerAddress, (request) => request.clientAddress, clock),
    },
    async (request, reply): Promise<ArticleRead> => {
      const { url } = parseOrThrow(Body, request.body, "The article link");
      await reserveTrialRead(request, reply, { trials, clock });
      const startedAt = clock().getTime();
      const page = await fetchPage(url);
      const read = withFeedOf(await fetchedArticle(page), page);
      request.log.info(
        apiLogLines.articles.read({
          outcome: read.status === "read" ? "read" : read.reason,
          words: read.status === "read" ? read.article.wordCount : null,
          ms: clock().getTime() - startedAt,
        }),
      );
      return read;
    },
  );
};
