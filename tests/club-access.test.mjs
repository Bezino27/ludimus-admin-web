import assert from "node:assert/strict";
import { test } from "node:test";
import { withClub } from "../src/api/clubScope.ts";
import { resolveClubAccess, sectionCapabilities } from "../src/context/clubAccess.ts";

const clubA = { id: 1, slug: "a", name: "A", is_active: true, roles: ["editor"], capabilities: ["posts.manage", "polls.manage"] };
const clubB = { id: 2, slug: "b", name: "B", is_active: true, roles: ["club_admin"], capabilities: ["pages.manage", "szfb.read", "szfb.sync.manual"] };
const inactive = { ...clubA, id: 3, is_active: false };

function account(clubs, fields = {}) {
  return { id: 10, is_platform_admin: false, platform_capabilities: [], available_clubs: clubs, ...fields };
}

test("selects the only active club and uses capabilities rather than role names", () => {
  const access = resolveClubAccess(account([inactive, clubA]));
  assert.equal(access.activeClub, clubA);
  assert.deepEqual(access.clubs, [clubA]);
  assert.deepEqual(Object.keys(sectionCapabilities).filter((key) => access.hasCapability(sectionCapabilities[key])), ["posts", "polls"]);
});

test("requires explicit selection for two active clubs and does not carry permissions across clubs or accounts", () => {
  const user = account([clubA, clubB]);
  assert.equal(resolveClubAccess(user).activeClub, undefined);
  const access = resolveClubAccess(user, { userId: 10, clubId: 2 });
  assert.equal(access.activeClub, clubB);
  assert.equal(access.hasCapability("szfb.sync.manual"), true);
  assert.equal(access.hasCapability("posts.manage"), false);
  assert.equal(access.hasCapability("szfb.watches.delete"), false);
  assert.equal(resolveClubAccess(user, { userId: 11, clubId: 2 }).activeClub, undefined);
  assert.equal(resolveClubAccess(user, { userId: 10, clubId: 99 }).activeClub, undefined);
});

test("platform capabilities require the platform flag and a selected club", () => {
  const platformCapabilities = ["szfb.competitions.configure"];
  assert.equal(resolveClubAccess(account([clubA], { platform_capabilities: platformCapabilities })).hasCapability(platformCapabilities[0]), false);
  const platform = account([clubA, clubB, inactive], { is_platform_admin: true, platform_capabilities: platformCapabilities });
  assert.equal(resolveClubAccess(platform).hasCapability(platformCapabilities[0]), false);
  const access = resolveClubAccess(platform, { userId: 10, clubId: 3 });
  assert.equal(access.activeClub, inactive);
  assert.equal(access.hasCapability(platformCapabilities[0]), true);
});

test("legacy memberships alone never grant access", () => {
  const access = resolveClubAccess({ id: 10, memberships: [{ club_id: 1, role: "club_admin" }] });
  assert.equal(access.permissionsReady, false);
  assert.equal(access.activeClub, undefined);
  assert.equal(access.hasCapability("posts.manage"), false);
});

test("club scope preserves existing API filters, replaces stale scope and rejects missing scope", () => {
  assert.equal(withClub("/api/admin/pages/sections/?page=5&club=old", "b"), "/api/admin/pages/sections/?page=5&club=b");
  assert.equal(withClub("/api/admin/szfb/competitions/1/sync/", "b"), "/api/admin/szfb/competitions/1/sync/?club=b");
  assert.throws(() => withClub("/api/admin/posts/", ""), /vyber klub/);
});

test("analytics follows the selected club capability and the platform role", () => {
  const capability = sectionCapabilities.analytics;
  const adminClub = { ...clubB, capabilities: [...clubB.capabilities, capability] };
  const user = account([clubA, adminClub]);
  assert.equal(resolveClubAccess(user).hasCapability(capability), false);
  assert.equal(resolveClubAccess(user, { userId: 10, clubId: clubA.id }).hasCapability(capability), false);
  assert.equal(resolveClubAccess(user, { userId: 10, clubId: adminClub.id }).hasCapability(capability), true);
  const platform = account([inactive], { is_platform_admin: true, platform_capabilities: [capability] });
  assert.equal(resolveClubAccess(platform, { userId: 10, clubId: inactive.id }).hasCapability(capability), true);
});
