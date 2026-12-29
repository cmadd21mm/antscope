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
    assert.equal(get({ peerId }), undefined);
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
