import assert from "node:assert/strict";
import {
  isPendingRewardsFilterPromptExpired,
  PENDING_REWARDS_FILTER_PROMPT_TTL_MS,
} from "../src/bot.js";

const createdAt = 1_000_000;

assert.equal(
  isPendingRewardsFilterPromptExpired({ createdAt }, createdAt),
  false,
  "fresh prompt is not expired",
);
assert.equal(
  isPendingRewardsFilterPromptExpired(
    { createdAt },
    createdAt + PENDING_REWARDS_FILTER_PROMPT_TTL_MS,
  ),
  false,
  "exactly at TTL boundary is still active (strict >)",
);
assert.equal(
  isPendingRewardsFilterPromptExpired(
    { createdAt },
    createdAt + PENDING_REWARDS_FILTER_PROMPT_TTL_MS + 1,
  ),
  true,
  "one ms past TTL is expired",
);
assert.equal(PENDING_REWARDS_FILTER_PROMPT_TTL_MS, 30 * 60 * 1000);

console.log("check-filter-prompt-ttl: ok");
