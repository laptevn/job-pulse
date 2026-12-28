export interface TelegramCredentials {
  apiId: number;
  apiHash: string;
}

export interface TelegramConfig extends TelegramCredentials {
  session: string;
  searchKeywords: string[];
}

export interface OpenAIConfig {
  apiKey: string;
  model: string;
  jobProbabilityThreshold: number;
  maximumPosts: number;
}

export interface TelegramBotConfig {
  token: string;
  targetChatId: string;
  previewLength: number;
}

export interface AppConfig extends TelegramConfig {
  openAI: OpenAIConfig;
  telegramBot: TelegramBotConfig;
}

function requireEnv(name: string, env: NodeJS.ProcessEnv): string {
  const value = env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export function loadTelegramCredentials(
  env: NodeJS.ProcessEnv = process.env,
): TelegramCredentials {
  const apiIdValue = requireEnv("TELEGRAM_API_ID", env);
  const apiId = Number(apiIdValue);

  if (!Number.isSafeInteger(apiId) || apiId <= 0) {
    throw new Error("TELEGRAM_API_ID must be a positive integer.");
  }

  return {
    apiId,
    apiHash: requireEnv("TELEGRAM_API_HASH", env),
  };
}

export function parseSearchKeywords(value: string): string[] {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('SEARCH_KEYWORDS must be a JSON array, for example ["typescript","node.js"].');
  }

  if (!Array.isArray(parsed)) {
    throw new Error("SEARCH_KEYWORDS must be a JSON array.");
  }

  const keywords = parsed
    .filter((keyword): keyword is string => typeof keyword === "string")
    .map((keyword) => keyword.trim())
    .filter(Boolean);

  if (keywords.length !== parsed.length || keywords.length === 0) {
    throw new Error("SEARCH_KEYWORDS must contain at least one non-empty string.");
  }

  return [...new Set(keywords)];
}

export function loadTelegramConfig(
  env: NodeJS.ProcessEnv = process.env,
): TelegramConfig {
  return {
    ...loadTelegramCredentials(env),
    session: requireEnv("TELEGRAM_SESSION", env),
    searchKeywords: parseSearchKeywords(requireEnv("SEARCH_KEYWORDS", env)),
  };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const previewLength = Number(requireEnv("TELEGRAM_PREVIEW_LENGTH", env));
  const jobProbabilityThreshold = Number(
    requireEnv("OPENAI_JOB_PROBABILITY_THRESHOLD", env),
  );
  const maximumPosts = Number(requireEnv("OPENAI_MAX_POSTS", env));

  if (!Number.isSafeInteger(previewLength) || previewLength < 20 || previewLength > 3_500) {
    throw new Error(
      "TELEGRAM_PREVIEW_LENGTH must be an integer between 20 and 3500.",
    );
  }

  if (
    !Number.isFinite(jobProbabilityThreshold) ||
    jobProbabilityThreshold <= 0 ||
    jobProbabilityThreshold > 1
  ) {
    throw new Error(
      "OPENAI_JOB_PROBABILITY_THRESHOLD must be greater than 0 and at most 1.",
    );
  }

  if (!Number.isSafeInteger(maximumPosts) || maximumPosts <= 0) {
    throw new Error("OPENAI_MAX_POSTS must be a positive integer.");
  }

  return {
    ...loadTelegramConfig(env),
    openAI: {
      apiKey: requireEnv("OPENAI_API_KEY", env),
      model: requireEnv("OPENAI_MODEL", env),
      jobProbabilityThreshold,
      maximumPosts,
    },
    telegramBot: {
      token: requireEnv("TELEGRAM_BOT_TOKEN", env),
      targetChatId: requireEnv("TELEGRAM_TARGET_CHAT_ID", env),
      previewLength,
    },
  };
}
