const test = require("node:test");
const assert = require("node:assert/strict");
const {
  formatPublishedPost,
  publishPosts,
  TelegramPublisher,
} = require("../dist/telegram/publisher.js");

function post(id, text) {
  return {
    id,
    channelId: "123",
    messageId: Number(id),
    channelTitle: "Engineering Jobs",
    text,
    date: 100,
    url: `https://t.me/engineering_jobs/${id}`,
  };
}

test("formatPublishedPost creates a short preview followed by the source link", () => {
  assert.equal(
    formatPublishedPost(post("1", "Hiring   a backend\nengineer today"), 20),
    "Hiring a backend en…\n\nhttps://t.me/engineering_jobs/1",
  );
});

test("publishPosts sends each post to the configured Telegram channel", async () => {
  const requests = [];
  const fetchImplementation = async (url, options) => {
    requests.push({ url, options });
    return {
      ok: true,
      status: 200,
      async json() {
        return { ok: true, result: {} };
      },
    };
  };
  const publisher = new TelegramPublisher(
    {
      token: "123:secret",
      targetChatId: "@job_pulse",
      previewLength: 300,
    },
    fetchImplementation,
  );

  await publishPosts(publisher, [post("1", "Backend role"), post("2", "QA role")]);

  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, "https://api.telegram.org/bot123:secret/sendMessage");
  assert.deepEqual(JSON.parse(requests[0].options.body), {
    chat_id: "@job_pulse",
    text: "Backend role\n\nhttps://t.me/engineering_jobs/1",
  });
});

test("TelegramPublisher reports Bot API errors", async () => {
  const publisher = new TelegramPublisher(
    {
      token: "123:secret",
      targetChatId: "@job_pulse",
      previewLength: 300,
    },
    async () => ({
      ok: false,
      status: 403,
      async json() {
        return { ok: false, description: "Forbidden: bot is not an administrator" };
      },
    }),
  );

  await assert.rejects(
    publisher.publish(post("1", "Backend role")),
    /bot is not an administrator/,
  );
});
