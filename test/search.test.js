const test = require("node:test");
const assert = require("node:assert/strict");
const bigInt = require("big-integer");
const { Api } = require("telegram");
const { searchPublicPosts } = require("../dist/telegram/search.js");

function createMessage(id, date, text) {
  return new Api.Message({
    id,
    peerId: new Api.PeerChannel({ channelId: bigInt(123) }),
    date,
    message: text,
  });
}

function createChannel() {
  return new Api.Channel({
    id: bigInt(123),
    accessHash: bigInt(456),
    title: "Engineering Jobs",
    username: "engineering_jobs",
    photo: new Api.ChatPhotoEmpty(),
    date: 0,
  });
}

test("searchPublicPosts uses the HTML app API flow and filters by date", async () => {
  const requests = [];
  const client = {
    async invoke(request) {
      requests.push(request);

      if (request instanceof Api.channels.CheckSearchPostsFlood) {
        return { queryIsFree: true, remains: 10 };
      }

      return new Api.messages.MessagesSlice({
        count: 3,
        messages: [
          createMessage(3, 300, "newer"),
          createMessage(2, 250, "in range"),
          createMessage(1, 100, "older"),
        ],
        chats: [createChannel()],
        users: [],
        topics: [],
      });
    },
  };

  const posts = await searchPublicPosts(client, "typescript", {
    start: 200,
    end: 300,
  });

  assert.equal(requests.length, 2);
  assert.ok(requests[0] instanceof Api.channels.CheckSearchPostsFlood);
  assert.ok(requests[1] instanceof Api.channels.SearchPosts);
  assert.equal(requests[1].query, "typescript");
  assert.equal(requests[1].allowPaidStars, undefined);
  assert.deepEqual(posts, [
    {
      id: "123:2",
      channelId: "123",
      messageId: 2,
      channelTitle: "Engineering Jobs",
      channelUsername: "engineering_jobs",
      text: "in range",
      date: 250,
      url: "https://t.me/engineering_jobs/2",
    },
  ]);
});

test("searchPublicPosts does not authorize a paid search", async () => {
  const client = {
    async invoke(request) {
      assert.ok(request instanceof Api.channels.CheckSearchPostsFlood);
      return { queryIsFree: false, remains: 0, waitTill: 500 };
    },
  };

  await assert.rejects(
    searchPublicPosts(client, "typescript", { start: 200, end: 300 }),
    /No Stars payment was authorized/,
  );
});
