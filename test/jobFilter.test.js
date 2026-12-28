const test = require("node:test");
const assert = require("node:assert/strict");
const {
  filterITJobPosts,
  limitPostsForAI,
} = require("../dist/openai/jobFilter.js");

function post(id, text) {
  return {
    id,
    channelId: "123",
    messageId: Number(id),
    channelTitle: "Jobs",
    text,
    date: 100,
  };
}

test("filterITJobPosts keeps only posts classified as IT vacancies", async () => {
  const requests = [];
  const client = {
    decisions: {
      async create(request) {
        requests.push(request);
        return {
          model: "gpt-6-luna",
          answers: [
            {
              type: "choice",
              name: "post_0",
              choice: true,
              confidence: 0.96,
              probabilities: [
                { value: true, probability: 0.93 },
                { value: false, probability: 0.07 },
              ],
            },
            {
              type: "choice",
              name: "post_1",
              choice: false,
              confidence: 0.99,
              probabilities: [
                { value: true, probability: 0.01 },
                { value: false, probability: 0.99 },
              ],
            },
          ],
          usage: {
            input_tokens: 10,
            input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
            output_tokens: 0,
            output_tokens_details: { reasoning_tokens: 0 },
            total_tokens: 10,
          },
        };
      },
    },
  };
  const vacancy = post("1", "Hiring a backend engineer");
  const course = post("2", "Join our programming course");

  const result = await filterITJobPosts(
    client,
    "gpt-6-luna",
    0.85,
    [vacancy, course],
  );

  assert.deepEqual(result, [vacancy]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, "gpt-6-luna");
  assert.match(requests[0].input, /\{"id":0,"text":"Hiring a backend engineer"\}/);
  assert.equal(requests[0].questions.length, 2);
  assert.deepEqual(
    requests[0].questions[0].choices.map(({ value }) => value),
    [true, false],
  );
});

test("filterITJobPosts does not call OpenAI for an empty result set", async () => {
  const client = {
    decisions: {
      async create() {
        throw new Error("should not be called");
      },
    },
  };

  assert.deepEqual(await filterITJobPosts(client, "gpt-6-luna", 0.85, []), []);
});

test("filterITJobPosts rejects a true choice below the probability threshold", async () => {
  const client = {
    decisions: {
      async create() {
        return {
          model: "gpt-6-luna",
          answers: [
            {
              type: "choice",
              name: "post_0",
              choice: true,
              confidence: 0.2,
              probabilities: [
                { value: true, probability: 0.6 },
                { value: false, probability: 0.4 },
              ],
            },
          ],
          usage: {
            input_tokens: 10,
            input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
            output_tokens: 0,
            output_tokens_details: { reasoning_tokens: 0 },
            total_tokens: 10,
          },
        };
      },
    },
  };

  assert.deepEqual(
    await filterITJobPosts(
      client,
      "gpt-6-luna",
      0.85,
      [post("1", "Possible engineering role")],
    ),
    [],
  );
});

test("limitPostsForAI keeps only the newest posts when the limit is exceeded", () => {
  const older = { ...post("1", "Older"), date: 100 };
  const newest = { ...post("2", "Newest"), date: 300 };
  const middle = { ...post("3", "Middle"), date: 200 };

  assert.deepEqual(limitPostsForAI([older, newest, middle], 2), [newest, middle]);
});
