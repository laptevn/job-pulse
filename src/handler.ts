import type { ScheduledHandler } from "aws-lambda";
import { loadConfig } from "./config";
import {
  createOpenAIClient,
  filterITJobPosts,
  limitPostsForAI,
} from "./openai/jobFilter";
import { getPreviousUtcDayRange, toIsoRange } from "./telegram/dateRange";
import { createAuthorizedTelegramClient } from "./telegram/client";
import { publishPosts, TelegramPublisher } from "./telegram/publisher";
import { searchPublicPosts, type TelegramPost } from "./telegram/search";

export const handler: ScheduledHandler = async (event) => {
  const config = loadConfig();
  const scheduledAt = event.time ? new Date(event.time) : new Date();
  const range = getPreviousUtcDayRange(scheduledAt);

  console.info("Starting Telegram job-post search.", {
    eventId: event.id,
    scheduledAt: scheduledAt.toISOString(),
    range: toIsoRange(range),
    keywordCount: config.searchKeywords.length,
  });

  const client = await createAuthorizedTelegramClient(config);

  try {
    const uniquePosts = new Map<string, TelegramPost>();

    for (const keyword of config.searchKeywords) {
      const posts = await searchPublicPosts(client, keyword, range);

      for (const post of posts) {
        uniquePosts.set(post.id, post);
      }

      console.info("Telegram keyword search completed.", {
        keyword,
        messagesFound: posts.length,
      });
    }

    console.info("Telegram search completed.", {
      messagesFound: uniquePosts.size,
      keywordCount: config.searchKeywords.length,
      range: toIsoRange(range),
    });

    const postsToClassify = limitPostsForAI(
      [...uniquePosts.values()],
      config.openAI.maximumPosts,
    );

    const openAI = createOpenAIClient(config.openAI);
    const matchingPosts = await filterITJobPosts(
      openAI,
      config.openAI.model,
      config.openAI.jobProbabilityThreshold,
      postsToClassify,
    );

    console.info("OpenAI IT job filtering completed.", {
      messagesEvaluated: postsToClassify.length,
      messagesFound: uniquePosts.size,
      ITJobsFound: matchingPosts.length,
      model: config.openAI.model,
      probabilityThreshold: config.openAI.jobProbabilityThreshold,
    });

    const publisher = new TelegramPublisher(config.telegramBot);
    await publishPosts(publisher, matchingPosts);

    console.info("Telegram publishing completed.", {
      messagesPublished: matchingPosts.length,
      targetChatId: config.telegramBot.targetChatId,
    });
  } finally {
    await client.disconnect();
  }
};
