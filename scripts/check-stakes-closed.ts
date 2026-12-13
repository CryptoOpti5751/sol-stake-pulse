/**
 * Closed / historical stakes filter: merge helpers, keyboard, formatting, CSV.
 */
import assert from "node:assert/strict";
import {
  applyStakesReportOptions,
  buildStakesCsv,
  formatStakesReportWithOptions,
  mergeClosedAccountsIntoSummary,
  stakesInlineKeyboard,
  stakesOptionsNeedClosed,
  type StakeAccountSummary,
  type WalletStakeSummary,
} from "../src/stakes.js";
import { mergeValidatorNames } from "../src/stakes-history.js";

const LIVE_VOTE = "VoteLive11111111111111111111111111111111111";
const CLOSED_VOTE = "VoteClosed111111111111111111111111111111111";

const liveAccount: StakeAccountSummary = {
  pubkey: "StakeLive1111111111111111111111111111111111",
  lamports: 2_000_000_000,
  sol: 2,
  state: "active",
  voter: LIVE_VOTE,
  staker: null,
  withdrawer: null,
  activationEpoch: 100,
  deactivationEpoch: null,
};

const closedAccount: StakeAccountSummary = {
  pubkey: "StakeClosed11111111111111111111111111111111",
  lamports: 5_000_000_000,
  sol: 5,
  state: "closed",
  voter: CLOSED_VOTE,
  staker: null,
  withdrawer: null,
  activationEpoch: null,
  deactivationEpoch: 742,
};

const baseSummary: WalletStakeSummary = {
  wallet: "Wallet111111111111111111111111111111111111111",
  accounts: [liveAccount],
  totalLamports: 2_000_000_000,
  totalSol: 2,
  counts: { active: 1, activating: 0, deactivating: 0, inactive: 0, closed: 0 },
  balancesSol: { active: 2, activating: 0, deactivating: 0, inactive: 0, closed: 0 },
};

assert.equal(stakesOptionsNeedClosed(null), false);
assert.equal(stakesOptionsNeedClosed({ states: ["active"] }), false);
assert.equal(stakesOptionsNeedClosed({ states: ["closed"] }), true);
assert.equal(stakesOptionsNeedClosed({ states: ["inactive", "closed"] }), true);

const merged = mergeClosedAccountsIntoSummary(baseSummary, [closedAccount]);
assert.equal(merged.accounts.length, 2);
assert.equal(merged.counts.closed, 1);
assert.equal(merged.counts.active, 1);
assert.equal(merged.balancesSol.closed, 5);
assert.equal(merged.totalSol, 7);
assert.equal(merged.accounts[0]?.pubkey, closedAccount.pubkey); // higher SOL first

const idempotent = mergeClosedAccountsIntoSummary(merged, [closedAccount]);
assert.equal(idempotent.accounts.length, 2);

const emptyMerge = mergeClosedAccountsIntoSummary(baseSummary, []);
assert.equal(emptyMerge.accounts.length, 1);
assert.equal(emptyMerge.totalSol, 2);

const names = mergeValidatorNames(
  new Map([[LIVE_VOTE, "LiveVal"]]),
  new Map([[CLOSED_VOTE, "ClosedVal"], [LIVE_VOTE, "Ignored"]]),
);
assert.equal(names.get(LIVE_VOTE), "LiveVal");
assert.equal(names.get(CLOSED_VOTE), "ClosedVal");

const filtered = applyStakesReportOptions(
  merged,
  { states: ["closed"] },
  names,
);
assert.equal(filtered.accounts.length, 1);
assert.equal(filtered.accounts[0]?.state, "closed");
assert.equal(filtered.totalSol, 5);

const report = formatStakesReportWithOptions(
  [merged],
  { states: ["closed"] },
  names,
);
assert.match(report, /closed/);
assert.match(report, /ClosedVal/);
assert.match(report, /Filters: states: closed/);
assert.match(report, /Rewards data by Vortex|Vortex/i);

const csv = buildStakesCsv([filtered], names, "abc123");
assert.match(csv.content, /closed/);
assert.match(csv.content, /ClosedVal/);
assert.equal(csv.rowCount, 1);

const keyboard = stakesInlineKeyboard("deadbeef", { states: ["closed"] });
const flat = keyboard.inline_keyboard.flat();
const closedBtn = flat.find((btn) => btn.callback_data.endsWith(":t:closed"));
assert.ok(closedBtn, "keyboard should include Closed / historical toggle");
assert.match(closedBtn.text, /Closed \/ historical/);
assert.match(closedBtn.text, /✓/);

console.log("stakes-closed checks passed");
