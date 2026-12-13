/**
 * Closed / historical stake accounts from Vortex authority rewards history.
 * On-chain RPC discovery cannot see accounts that have been closed/withdrawn;
 * Vortex still lists every stake account an authority ever held.
 */

import {
  type StakeAccountSummary,
  type ValidatorNameMap,
} from "./stakes.js";
import { isValidSolanaAddress } from "./wallets.js";

const VORTEX_BASE = "https://api.vx.tools";
/** Closed-account discovery can stream a large history; keep in line with rewards. */
const VORTEX_TIMEOUT_MS = 90_000;
const MAX_STREAM_ROWS = 100_000;
const LAMPORTS_PER_SOL = 1_000_000_000;

type VortexRole = "withdrawer" | "staker";

type LatestHistoricalRow = {
  stakeAccount: string;
  epoch: number;
  voteKey: string | null;
  name: string | null;
  state: string | null;
  /** Prefer effective stake; fall back to delegated (lamports). */
  lamports: number;
};

export class StakeHistoryError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "StakeHistoryError";
  }
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asStringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function shortAddress(address: string): string {
  if (address.length <= 12) {
    return address;
  }
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

function parseHistoryLine(line: string): LatestHistoricalRow | null {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return null;
  }
  const epoch = parsed.epoch;
  const stakeAccount = parsed.stakeAccount;
  if (typeof epoch !== "number" || !Number.isFinite(epoch)) {
    return null;
  }
  if (typeof stakeAccount !== "string" || !stakeAccount) {
    return null;
  }
  const effective = asFiniteNumber(parsed.effective);
  const delegated = asFiniteNumber(parsed.delegatedStake);
  const lamports = Math.max(0, effective ?? delegated ?? 0);
  return {
    stakeAccount,
    epoch: Math.floor(epoch),
    voteKey: asStringOrNull(parsed.voteKey),
    name: asStringOrNull(parsed.name),
    state: asStringOrNull(parsed.state),
    lamports,
  };
}

async function consumeLatestByStakeAccount(
  res: Response,
  into: Map<string, LatestHistoricalRow>,
): Promise<number> {
  if (!res.body) {
    const text = await res.text();
    let rows = 0;
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) {
        continue;
      }
      rows += 1;
      if (rows > MAX_STREAM_ROWS) {
        throw new StakeHistoryError(
          `Vortex stake history exceeded ${MAX_STREAM_ROWS.toLocaleString("en-US")} rows.`,
        );
      }
      const parsed = parseHistoryLine(line);
      if (!parsed) {
        continue;
      }
      const prev = into.get(parsed.stakeAccount);
      if (!prev || parsed.epoch >= prev.epoch) {
        into.set(parsed.stakeAccount, parsed);
      }
    }
    return rows;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let rows = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const rawLine = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");
      const line = rawLine.trim();
      if (!line) {
        continue;
      }
      rows += 1;
      if (rows > MAX_STREAM_ROWS) {
        throw new StakeHistoryError(
          `Vortex stake history exceeded ${MAX_STREAM_ROWS.toLocaleString("en-US")} rows.`,
        );
      }
      const parsed = parseHistoryLine(line);
      if (!parsed) {
        continue;
      }
      const prev = into.get(parsed.stakeAccount);
      if (!prev || parsed.epoch >= prev.epoch) {
        into.set(parsed.stakeAccount, parsed);
      }
    }
  }
  const tail = buffer.trim();
  if (tail) {
    rows += 1;
    const parsed = parseHistoryLine(tail);
    if (parsed) {
      const prev = into.get(parsed.stakeAccount);
      if (!prev || parsed.epoch >= prev.epoch) {
        into.set(parsed.stakeAccount, parsed);
      }
    }
  }
  return rows;
}

async function fetchLatestAccountsForRole(
  address: string,
  role: VortexRole,
): Promise<Map<string, LatestHistoricalRow> | null> {
  const url = new URL(`${VORTEX_BASE}/stake/authority/rewards`);
  url.searchParams.set("address", address);
  url.searchParams.set("role", role);
  url.searchParams.set("format", "jsonl");
  url.searchParams.set("units", "lamports");

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/x-ndjson, application/json, text/plain" },
      signal: AbortSignal.timeout(VORTEX_TIMEOUT_MS),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new StakeHistoryError(
      `Could not reach Vortex for closed/historical stakes (${shortAddress(address)}): ${detail}`,
      { cause: err },
    );
  }

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new StakeHistoryError(
      `Vortex stake history failed (HTTP ${res.status}) for ${shortAddress(address)}.`,
    );
  }

  const into = new Map<string, LatestHistoricalRow>();
  await consumeLatestByStakeAccount(res, into);
  return into;
}

function toClosedSummary(row: LatestHistoricalRow): StakeAccountSummary {
  return {
    pubkey: row.stakeAccount,
    lamports: row.lamports,
    sol: row.lamports / LAMPORTS_PER_SOL,
    state: "closed",
    voter: row.voteKey,
    staker: null,
    withdrawer: null,
    activationEpoch: null,
    /** Last Vortex-indexed epoch for this account (best-effort historical marker). */
    deactivationEpoch: row.epoch,
  };
}

/**
 * Discover stake accounts that appear in Vortex authority history but are not
 * among the live on-chain `livePubkeys` set (closed / withdrawn / gone).
 * Prefer withdrawer role; fall back to staker.
 */
export async function discoverClosedStakeAccounts(
  walletAddress: string,
  livePubkeys: ReadonlySet<string>,
): Promise<{ accounts: StakeAccountSummary[]; names: Map<string, string | null> }> {
  if (!isValidSolanaAddress(walletAddress)) {
    throw new Error("Invalid Solana address");
  }
  const address = walletAddress.trim();
  const asWithdrawer = await fetchLatestAccountsForRole(address, "withdrawer");
  const latest =
    asWithdrawer && asWithdrawer.size > 0
      ? asWithdrawer
      : ((await fetchLatestAccountsForRole(address, "staker")) ?? asWithdrawer);

  const names = new Map<string, string | null>();
  const accounts: StakeAccountSummary[] = [];
  if (!latest || latest.size === 0) {
    return { accounts, names };
  }

  for (const row of latest.values()) {
    if (livePubkeys.has(row.stakeAccount)) {
      continue;
    }
    accounts.push(toClosedSummary(row));
    if (row.voteKey) {
      names.set(row.voteKey, row.name);
    }
  }

  accounts.sort((a, b) => b.lamports - a.lamports);
  return { accounts, names };
}

/** Merge Vortex display names from closed-account discovery into an existing map. */
export function mergeValidatorNames(
  base: ValidatorNameMap | undefined,
  extra: Map<string, string | null>,
): Map<string, string | null> {
  const out = new Map<string, string | null>(base ?? []);
  for (const [vote, name] of extra) {
    if (!out.has(vote) || out.get(vote) == null) {
      out.set(vote, name);
    }
  }
  return out;
}
