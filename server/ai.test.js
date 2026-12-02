const test = require("node:test");
const assert = require("node:assert/strict");

const { createAssistantReply } = require("./ai");

test("converts an upstream timeout into a clear learner-facing message", async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  const previousFetch = global.fetch;
  process.env.OPENAI_API_KEY = "test-key";
  global.fetch = async () => {
    throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
  };

  try {
    await assert.rejects(
      createAssistantReply({ instructions: "test", input: "test", timeoutMs: 85000 }),
      (error) => error.status === 504 && /mais tempo que o esperado/i.test(error.message) && /nenhum cronograma foi salvo/i.test(error.message),
    );
  } finally {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});
