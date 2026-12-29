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
  assert.equal(reason(get({ effectiveReputationScore: 60 }), 60, 0), "Pass"));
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
    "Pass",
  );
});
test("skips ambiguous routing IDs", () => {
  for (const peerId of ["", "id@peer", "a b", {}, 42])
    assert.equal(get({ peerId }), undefined);
  assert.equal(get({ serviceId: "vendor/model" }).route, "abc@vendor/model");
});
