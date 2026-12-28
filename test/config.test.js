const test = require("node:test");
const assert = require("node:assert/strict");
const {
  loadConfig,
  loadTelegramConfig,
  parseSearchKeywords,
} = require("../dist/config.js");

test("parseSearchKeywords preserves phrases and removes duplicates", () => {
  assert.deepEqual(
    parseSearchKeywords('["TypeScript developer", "Node.js", "Node.js"]'),
    ["TypeScript developer", "Node.js"],
  );
});

test("loadConfig reads OpenAI configuration", () => {
  assert.deepEqual(
    loadConfig({
      TELEGRAM_API_ID: "123456",
      TELEGRAM_API_HASH: "hash",
      TELEGRAM_SESSION: "session",
      SEARCH_KEYWORDS: '["typescript"]',
      OPENAI_API_KEY: "openai-key",
      OPENAI_MODEL: "gpt-6-luna",
      OPENAI_JOB_PROBABILITY_THRESHOLD: "0.85",
      OPENAI_MAX_POSTS: "50",
      TELEGRAM_BOT_TOKEN: "bot-token",
      TELEGRAM_TARGET_CHAT_ID: "@job_pulse",
      TELEGRAM_PREVIEW_LENGTH: "300",
    }),
    {
      apiId: 123456,
      apiHash: "hash",
      session: "session",
      searchKeywords: ["typescript"],
      openAI: {
        apiKey: "openai-key",
        model: "gpt-6-luna",
        jobProbabilityThreshold: 0.85,
        maximumPosts: 50,
      },
      telegramBot: {
        token: "bot-token",
        targetChatId: "@job_pulse",
        previewLength: 300,
      },
    },
  );
});

test("parseSearchKeywords rejects invalid input", () => {
  assert.throws(() => parseSearchKeywords("typescript,node.js"), /JSON array/);
  assert.throws(() => parseSearchKeywords("[]"), /at least one/);
  assert.throws(() => parseSearchKeywords('["typescript", 42]'), /non-empty string/);
});

test("loadTelegramConfig reads and validates environment values", () => {
  assert.deepEqual(
    loadTelegramConfig({
      TELEGRAM_API_ID: "123456",
      TELEGRAM_API_HASH: "hash",
      TELEGRAM_SESSION: "session",
      SEARCH_KEYWORDS: '["typescript"]',
    }),
    {
      apiId: 123456,
      apiHash: "hash",
      session: "session",
      searchKeywords: ["typescript"],
    },
  );
});
