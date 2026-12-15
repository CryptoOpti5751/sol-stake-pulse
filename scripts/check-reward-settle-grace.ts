import assert from "node:assert/strict";
import {
  nextRewardEpochCursor,
  planRewardEpochScan,
  REWARD_INFLATION_SETTLE_MIN_SLOTS,
} from "../src/notifications.js";

const lastCompleted = 1114;

// Fresh user: scan latest completed epoch.
{
  const plan = planRewardEpochScan(null, lastCompleted, 100);
  assert.equal(plan.fromEpoch, lastCompleted);
  assert.equal(plan.withinSettleWindow, true);
}

// Already settled inside settle window → do NOT re-open (would spam every poll).
{
  const plan = planRewardEpochScan(lastCompleted, lastCompleted, 10_000);
  assert.equal(plan.fromEpoch, null);
  assert.equal(plan.withinSettleWindow, true);
}

// Already settled, past settle window → do not re-scan.
{
  const plan = planRewardEpochScan(
    lastCompleted,
    lastCompleted,
    REWARD_INFLATION_SETTLE_MIN_SLOTS,
  );
  assert.equal(plan.fromEpoch, null);
  assert.equal(plan.withinSettleWindow, false);
}

// Behind by one: scan forward from next epoch.
{
  const plan = planRewardEpochScan(1113, lastCompleted, 100);
  assert.equal(plan.fromEpoch, 1114);
}

// Empty fetch inside window keeps prior cursor (including null) — this is how we
// avoid settling before inflation rewards exist, without re-sending later.
assert.equal(nextRewardEpochCursor(1113, lastCompleted, 3, 0, true), 1113);
assert.equal(nextRewardEpochCursor(null, lastCompleted, 3, 0, true), null);
assert.equal(nextRewardEpochCursor(lastCompleted, lastCompleted, 3, 0, true), lastCompleted);

// Empty fetch after window settles.
assert.equal(nextRewardEpochCursor(1113, lastCompleted, 3, 0, false), lastCompleted);

// Found rewards → settle to lastCompleted even inside window.
assert.equal(nextRewardEpochCursor(1113, lastCompleted, 3, 2, true), lastCompleted);

// No stake accounts → settle immediately.
assert.equal(nextRewardEpochCursor(null, lastCompleted, 0, 0, true), lastCompleted);

assert.ok(REWARD_INFLATION_SETTLE_MIN_SLOTS >= 15_000);

console.log("check-reward-settle-grace: ok");
