import assert from "node:assert/strict";
import { test } from "node:test";
import { personDeadline, personRole, personStatus, progressSummary } from "../src/components/ludimusProgress.ts";

const coach = { name: "Tomáš", role: "coach", category: "Muži A", status: "answered", deadline: "" };
const player = { name: "Marko", role: "mvp", category: "Muži A", status: "waiting", deadline: "2027-01-03T10:00:00+01:00" };

test("describes every person of the interview", () => {
  assert.equal(personRole(coach), "tréner, Muži A");
  assert.equal(personStatus(player), "Čaká sa na rozhovor");
  assert.match(personDeadline(player), /3\. 1\..*10:00/);
  assert.equal(personDeadline({ ...player, status: "declined" }), "");
  assert.equal(personDeadline(coach), "");
});

test("counts finished interviews only while they are collected", () => {
  const progress = { status: "collecting", status_label: "Čaká sa na rozhovory", people: [coach, player], notes: [], new_text: null };
  assert.equal(progressSummary(progress), "Čaká sa na rozhovory (1 z 2)");
  assert.equal(progressSummary({ ...progress, status: "ready", status_label: "Čaká na kontrolu" }), "Čaká na kontrolu");
});
