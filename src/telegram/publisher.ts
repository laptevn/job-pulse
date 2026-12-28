import type { TelegramBotConfig } from "../config";
import type { TelegramPost } from "./search";

interface TelegramBotResponse {
  ok: boolean;
  description?: string;
}

function createPreview(text: string, maximumLength: number): string {
  const normalized = text.replace(/\s+/g, " ").trim() || "[Media post]";
  const characters = Array.from(normalized);

  if (characters.length <= maximumLength) {
    return normalized;
  }

  return `${characters.slice(0, maximumLength - 1).join("")}…`;
}

export function formatPublishedPost(
  post: TelegramPost,
  previewLength: number,
): string {
  return `${createPreview(post.text, previewLength)}\n\n${post.url}`;
}

export class TelegramPublisher {
  public constructor(
    private readonly config: TelegramBotConfig,
    private readonly fetchImplementation: typeof fetch = fetch,
  ) {}

  public async publish(post: TelegramPost): Promise<void> {
    const response = await this.fetchImplementation(
      `https://api.telegram.org/bot${this.config.token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: this.config.targetChatId,
          text: formatPublishedPost(post, this.config.previewLength),
        }),
      },
    );
    const result = (await response.json()) as TelegramBotResponse;

    if (!response.ok || !result.ok) {
      throw new Error(
        `Telegram Bot API rejected the message: ${result.description ?? `HTTP ${response.status}`}`,
      );
    }
  }
}

export async function publishPosts(
  publisher: TelegramPublisher,
  posts: TelegramPost[],
): Promise<void> {
  for (const post of posts) {
    await publisher.publish(post);
  }
}
