import test from "node:test";
import assert from "node:assert/strict";
import { offers, reason } from "../core.js";
const peer = {
  peerId: "abc",
  serviceId: "test",
  reputationScore: 100,
  inputUsdPerMillion: 0,
  outputUsdPerMillion: 0,
};
const get = (p) =>
  offers({ data: [{ type: "text", peers: [{ ...peer, ...p }] }] })[0];
test("does not substitute a different reputation field", () =>
  assert.equal(reason(get({}), 60, 1), "Unscored"));
test("zero price and exact threshold pass", () =>
  assert.equal(
    reason(get({ effectiveReputationScore: 60 }), 60, 0),
    "Matches filters",
  ));
test("reports failed health", () =>
  assert.equal(
    reason(get({ health: { status: "failing" } }), 0, 1),
    "Failing",
  ));
test("rejects non-catalog", () => assert.throws(() => offers({})));

test("strict health excludes unknown while preserving zero rates", () => {
  const valid = { effectiveReputationScore: 60 };
  assert.equal(reason(get(valid), 60, 0, true), "Unconfirmed");
  assert.equal(
    reason(get({ ...valid, health: { status: "healthy" } }), 60, 0, true),
    "Matches filters",
  );
});
test("skips ambiguous routing IDs", () => {
  for (const peerId of ["", "id@peer", "a b", {}, 42])
    assert.throws(() => get({ peerId }), /Invalid routing/);
  assert.equal(get({ serviceId: "vendor/model" }).route, "abc@vendor/model");
});

import { compare, snapshot } from "../core.js";
import before from "../before.json" with { type: "json" };
import after from "../after.json" with { type: "json" };
test("stable routes distinguish price changes, health and replacement", () => {
  const left = offers(before),
    right = offers(after);
  assert.deepEqual(
    compare(left, right).map((c) => [c.status, c.fields]),
    [
      ["Repriced", ["input"]],
      ["Repriced", ["cache"]],
      ["Updated", ["health", "score"]],
      ["Removed", []],
      ["Added", []],
    ],
  );
  assert.deepEqual(compare(left.reverse(), offers(snapshot(left, "test"))), []);
  assert.throws(() => compare([...left, left[0]], right), /ambiguous/);
});
test("unavailable prices differ from free ones", () => {
  const a = get({});
  assert.deepEqual(compare([a], [{ ...a, output: null }])[0].fields, [
    "output",
  ]);
});

test("incomplete responses cannot imply mass removals", () => {
  for (const data of [
    [],
    [{ id: "example", type: "text" }],
    [{ peers: [] }],
    [...before.data, { id: "bad" }],
  ])
    assert.throws(() => offers({ data }), /Incomplete/);
  assert.throws(() => offers({ ...before, truncated: true }));
});

import { estimate, evidence } from "../core.js";
test("public market scores stay separate and capped catalogs cannot imply removals", () => {
  const row = {
    peerId: "a",
    provider: "b",
    service: "gpt",
    protocols: ["openai-responses"],
    sellerOnChainReputationScore: 42,
    inputUsdPerMillion: 1,
    outputUsdPerMillion: 2,
  };
  const a = offers({ offerings: [row, { ...row, provider: "c" }] });
  assert.equal(a[0].score, 42);
  assert.deepEqual(compare(a, offers(snapshot(a, "today"))), []);
  assert.throws(() => compare(a, offers(before)), /differ/);
  assert.throws(
    () =>
      compare(a, offers({ offerings: [row], totals: { activeOfferings: 2 } })),
    /Capped/,
  );
  assert.equal(estimate(a[0], 100, 0, 100), 0.0003);
  assert.equal(estimate(a[0], 100, 40, 100), null);
  assert.throws(() => estimate(a[0], 100, 101, 1));
  assert.equal(evidence(Array(8).fill(5), 0.25).breadth, 20);
});
