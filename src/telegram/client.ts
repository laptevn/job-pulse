import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import type { TelegramCredentials } from "../config";

interface AuthorizedTelegramConfig extends TelegramCredentials {
  session: string;
}

function createTelegramClient(
  credentials: TelegramCredentials,
  session: StringSession,
): TelegramClient {
  return new TelegramClient(session, credentials.apiId, credentials.apiHash, {
    connectionRetries: 3,
    floodSleepThreshold: 0,
  });
}

export async function createAuthorizedTelegramClient(
  config: AuthorizedTelegramConfig,
): Promise<TelegramClient> {
  const client = createTelegramClient(config, new StringSession(config.session));
  await client.connect();

  if (!(await client.checkAuthorization())) {
    await client.disconnect();
    throw new Error(
      "TELEGRAM_SESSION is not authorized. Run npm run telegram:auth to create a new session.",
    );
  }

  return client;
}

export function createUnauthenticatedTelegramClient(
  credentials: TelegramCredentials,
): { client: TelegramClient; session: StringSession } {
  const session = new StringSession("");

  return {
    client: createTelegramClient(credentials, session),
    session,
  };
}
