import { Api, TelegramClient } from "telegram";
import type { UnixTimeRange } from "./dateRange";

const SEARCH_PAGE_SIZE = 30;

type ChannelMessage = Api.Message & { peerId: Api.PeerChannel };

export interface TelegramPost {
  id: string;
  channelId: string;
  messageId: number;
  channelTitle: string;
  channelUsername?: string;
  text: string;
  date: number;
  url: string;
}

interface SearchCursor {
  offsetRate: number;
  offsetPeer: Api.TypeInputPeer;
  offsetId: number;
}

function getChannel(
  chats: Api.TypeChat[],
  channelId: Api.PeerChannel["channelId"],
): Api.Channel | undefined {
  return chats.find(
    (chat): chat is Api.Channel =>
      chat instanceof Api.Channel && chat.id.equals(channelId),
  );
}

function getActiveUsername(channel: Api.Channel): string | undefined {
  return (
    channel.username ??
    channel.usernames?.find((username) => username.active)?.username
  );
}

function toTelegramPost(
  message: ChannelMessage,
  channel: Api.Channel,
): TelegramPost {
  const channelId = message.peerId.channelId.toString();
  const channelUsername = getActiveUsername(channel);

  return {
    id: `${channelId}:${message.id}`,
    channelId,
    messageId: message.id,
    channelTitle: channel.title,
    channelUsername,
    text: message.message || "[Media post]",
    date: message.date,
    url: channelUsername
      ? `https://t.me/${channelUsername}/${message.id}`
      : `https://t.me/c/${channelId}/${message.id}`,
  };
}

async function ensureFreeSearchAvailable(
  client: TelegramClient,
  keyword: string,
): Promise<void> {
  if (keyword.startsWith("#")) {
    return;
  }

  const quota = await client.invoke(
    new Api.channels.CheckSearchPostsFlood({ query: keyword }),
  );

  if (!quota.queryIsFree && quota.remains <= 0) {
    const availableAt = quota.waitTill
      ? ` Free searches resume at ${new Date(quota.waitTill * 1_000).toISOString()}.`
      : "";

    throw new Error(
      `Telegram free-search allowance is exhausted.${availableAt} No Stars payment was authorized.`,
    );
  }
}

function createSearchRequest(
  keyword: string,
  cursor: SearchCursor,
): Api.channels.SearchPosts {
  const searchTerm = keyword.startsWith("#")
    ? { hashtag: keyword.slice(1) }
    : { query: keyword };

  return new Api.channels.SearchPosts({
    ...searchTerm,
    ...cursor,
    limit: SEARCH_PAGE_SIZE,
  });
}

export async function searchPublicPosts(
  client: TelegramClient,
  keyword: string,
  range: UnixTimeRange,
): Promise<TelegramPost[]> {
  await ensureFreeSearchAvailable(client, keyword);

  const posts = new Map<string, TelegramPost>();
  let cursor: SearchCursor = {
    offsetRate: 0,
    offsetPeer: new Api.InputPeerEmpty(),
    offsetId: 0,
  };

  for (;;) {
    const response = await client.invoke(createSearchRequest(keyword, cursor));

    if (response instanceof Api.messages.MessagesNotModified) {
      break;
    }

    const messages = response.messages.filter(
      (message): message is ChannelMessage =>
        message instanceof Api.Message &&
        message.peerId instanceof Api.PeerChannel,
    );

    for (const message of messages) {
      if (message.date < range.start || message.date >= range.end) {
        continue;
      }

      const channel = getChannel(response.chats, message.peerId.channelId);

      if (channel) {
        const post = toTelegramPost(message, channel);
        posts.set(post.id, post);
      }
    }

    const reachedOlderMessages = messages.some(
      (message) => message.date < range.start,
    );
    const lastMessage = messages.at(-1);

    if (
      reachedOlderMessages ||
      !lastMessage ||
      response.messages.length < SEARCH_PAGE_SIZE
    ) {
      break;
    }

    const channel = getChannel(response.chats, lastMessage.peerId.channelId);

    if (!channel?.accessHash) {
      console.warn("Telegram search pagination stopped: missing channel access hash.", {
        keyword,
        channelId: lastMessage.peerId.channelId.toString(),
        messageId: lastMessage.id,
      });
      break;
    }

    cursor = {
      offsetRate:
        response instanceof Api.messages.MessagesSlice && response.nextRate
          ? response.nextRate
          : lastMessage.date,
      offsetPeer: new Api.InputPeerChannel({
        channelId: channel.id,
        accessHash: channel.accessHash,
      }),
      offsetId: lastMessage.id,
    };
  }

  return [...posts.values()];
}
