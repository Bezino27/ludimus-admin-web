import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const requests = [];
const apiKey = Symbol.for("ludimus.recruitment-test.axios");
globalThis[apiKey] = {
  get: async (url, config) => {
    requests.push({ url, config });
    return { data: {} };
  },
  post: async (url, data) => {
    requests.push({ url, data });
    return { data: { status: "sent", copy_status: "failed" } };
  },
};
const recruitmentModule = new URL("../src/api/recruitment.ts", import.meta.url);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === recruitmentModule.href) {
      if (specifier === "./axios") {
        return {
          url: 'data:text/javascript,export default globalThis[Symbol.for("ludimus.recruitment-test.axios")]',
          shortCircuit: true,
        };
      }
      if (specifier === "./config") {
        return { url: 'data:text/javascript,export const ADMIN_API_PREFIX = "/api/admin"', shortCircuit: true };
      }
      if (specifier === "./clubScope") return nextResolve("./clubScope.ts", context);
    }
    return nextResolve(specifier, context);
  },
});
let client;
try {
  client = await import(recruitmentModule.href);
} finally {
  hooks.deregister();
  delete globalThis[apiKey];
}

test("recruitment requests use selected club, stable send key and independent SMTP and Sent results", async () => {
  const requestId = "e452e553-123a-4ceb-bc10-9cba84491f00";
  const result = await client.sendRecruitmentEmail("club-a", 52, "Predmet", "<p><strong>Správa</strong></p>", requestId);
  assert.deepEqual(result, { status: "sent", copy_status: "failed" });
  assert.deepEqual(requests[0], {
    url: "/api/admin/recruitment/applications/52/emails/?club=club-a",
    data: { subject: "Predmet", body_html: "<p><strong>Správa</strong></p>", request_id: requestId },
  });
  await client.listApplications("club-b", { archived: false, is_new: true }, 2);
  assert.equal(requests[1].url, "/api/admin/recruitment/applications/?club=club-b");
  assert.equal(requests[1].config.params.is_new, true);
  await client.listMessageTemplates("club-b");
  assert.equal(requests[2].url, "/api/admin/recruitment/clubs/club-b/templates/");
  const signal = new AbortController().signal;
  await client.getRecruitmentSentPreview("club-b", 52, 4, signal);
  assert.deepEqual(requests[3], {
    url: "/api/admin/recruitment/applications/52/emails/4/?club=club-b", config: { signal },
  });
});
