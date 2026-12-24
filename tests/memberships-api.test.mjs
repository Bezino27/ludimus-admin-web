import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import axios, { AxiosError } from "axios";

const api = axios.create();
const membershipModule = new URL("../src/api/memberships.ts", import.meta.url);
const mockedAxiosKey = Symbol.for("ludimus.memberships-test.axios");
globalThis[mockedAxiosKey] = api;

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === membershipModule.href) {
      if (specifier === "./axios") {
        return {
          url: 'data:text/javascript,export default globalThis[Symbol.for("ludimus.memberships-test.axios")]',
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
  client = await import(membershipModule.href);
} finally {
  hooks.deregister();
  delete globalThis[mockedAxiosKey];
}

const membership = {
  id: 8,
  user: { id: 17, username: "editor", first_name: "", last_name: "", email: "", is_active: true },
  club: { id: 1, slug: "atu-kosice", name: "ATU Košice", is_active: true },
  role: "editor",
  is_active: true,
};

function mockRequests(dataForRequest) {
  const requests = [];
  api.defaults.adapter = async (config) => {
    requests.push(config);
    const data = dataForRequest(config);
    return { data, config, status: 200, statusText: "OK", headers: {} };
  };
  return requests;
}

test("lists only the selected club and preserves boolean filters and pagination", async () => {
  const page = { count: 1, next: null, previous: null, results: [membership] };
  const requests = mockRequests(() => page);
  const result = await client.listMemberships("atu-kosice", {
    club: "other", search: " editor ", role: "editor", is_active: false, user_is_active: true, page: 2, page_size: 25,
  });
  assert.deepEqual(result, page);
  assert.equal(requests[0].url, "/api/admin/memberships/?club=atu-kosice");
  assert.equal(requests[0].params.club, undefined);
  assert.deepEqual(requests[0].params, {
    user: undefined, search: "editor", role: "editor", is_active: false, user_is_active: true, page: 2, page_size: 25,
  });
});

test("checks club ownership before PATCH and before requesting history", async () => {
  const requests = mockRequests(() => membership);
  await assert.rejects(client.getMembership(8, "other"), { name: "MembershipClubMismatchError" });
  await assert.rejects(client.updateMembership(8, "other", { role: "club_admin" }), { name: "MembershipClubMismatchError" });
  await assert.rejects(client.getMembershipHistory(8, "other"), { name: "MembershipClubMismatchError" });
  assert.deepEqual(requests.map(({ method, url }) => [method, url]), Array.from(
    { length: 3 }, () => ["get", "/api/admin/memberships/8/?club=other"],
  ));
});

test("writes a partial change and retrieves paginated audit history for matching membership", async () => {
  const history = { count: 0, next: null, previous: null, results: [] };
  const requests = mockRequests(({ url, method }) => (
    url.includes("/history/") ? history : method === "patch" ? { ...membership, is_active: false } : membership
  ));
  assert.equal((await client.updateMembership(8, "atu-kosice", { is_active: false })).is_active, false);
  assert.deepEqual(JSON.parse(requests[1].data), { is_active: false });
  assert.deepEqual(await client.getMembershipHistory(8, "atu-kosice", { page: 2 }), history);
  assert.equal(requests[3].url, "/api/admin/memberships/8/history/?club=atu-kosice");
  assert.deepEqual(requests[3].params, { page: 2, page_size: undefined });
});

test("preserves backend conflict codes for the future UI", async () => {
  mockRequests((config) => {
    if (config.method === "patch") {
      throw new AxiosError("Conflict", undefined, config, undefined, {
        status: 409, data: { code: "last_club_admin", detail: "Posledný správca" }, config,
        statusText: "Conflict", headers: {},
      });
    }
    return membership;
  });
  await assert.rejects(client.updateMembership(8, "atu-kosice", { is_active: false }),
    (error) => error.response?.status === 409 && error.response.data.code === "last_club_admin");
});
