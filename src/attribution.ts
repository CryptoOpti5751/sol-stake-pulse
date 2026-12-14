/**
 * User-facing data-source attribution for Telegram (HTML) and docs.
 * CoinGecko: https://brand.coingecko.com/resources/attribution-guide
 * Helius: brand kit at https://www.helius.dev/brand (no mandatory RPC credit phrase;
 * we still name the provider wherever Solana JSON-RPC results are shown).
 */

export const COINGECKO_ATTRIBUTION_URL = "https://www.coingecko.com/";
/** KIT / brand-aligned attribution shown wherever CoinGecko prices appear. */
export const COINGECKO_ATTRIBUTION_TEXT = "Data by Coingecko API";
export const VORTEX_ATTRIBUTION_TEXT = "Rewards data by Vortex";

export const HELIUS_ATTRIBUTION_URL = "https://www.helius.dev/";
/** Credit for Solana JSON-RPC via Helius (stake discovery, epoch timing, notify polls). */
export const HELIUS_ATTRIBUTION_TEXT = "RPC by Helius";

/** Telegram HTML hyperlink for CoinGecko price attribution. */
export function formatCoinGeckoAttributionHtml(): string {
  return `<a href="${COINGECKO_ATTRIBUTION_URL}">${COINGECKO_ATTRIBUTION_TEXT}</a>`;
}

/** Plain Vortex rewards attribution (no official brand URL required). */
export function formatVortexAttribution(): string {
  return VORTEX_ATTRIBUTION_TEXT;
}

/** Telegram HTML hyperlink for Helius RPC attribution. */
export function formatHeliusAttributionHtml(): string {
  return `<a href="${HELIUS_ATTRIBUTION_URL}">${HELIUS_ATTRIBUTION_TEXT}</a>`;
}

/** Plain Helius RPC attribution (for non-HTML Telegram messages). */
export function formatHeliusAttribution(): string {
  return HELIUS_ATTRIBUTION_TEXT;
}

/**
 * Footer used wherever both CoinGecko prices and Vortex rewards appear.
 * Send with Telegram `parse_mode: "HTML"`.
 */
export function formatPriceAndRewardsAttributionHtml(): string {
  return `${formatCoinGeckoAttributionHtml()} · ${formatVortexAttribution()}`;
}

/**
 * Redact API keys / sensitive query params from an RPC URL for logs.
 * Keeps host so operators can tell public mainnet vs Helius vs other providers.
 * Prefer `formatErrorForUser` / `redactSecretsInText` from `secrets.ts` for Telegram replies.
 */
export function redactRpcUrlForLog(rpcUrl: string): string {
  try {
    const url = new URL(rpcUrl);
    if (url.searchParams.has("api-key")) {
      url.searchParams.set("api-key", "***");
    }
    for (const key of [...url.searchParams.keys()]) {
      if (/key|token|secret|auth/i.test(key) && key !== "api-key") {
        url.searchParams.set(key, "***");
      }
    }
    return url.toString();
  } catch {
    return rpcUrl.replace(/([?&](?:api-key|api_key|apikey|token)=)[^&]*/gi, "$1***");
  }
}

/** True when `SOLANA_RPC_URL` points at a Helius host. */
export function isHeliusRpcUrl(rpcUrl: string): boolean {
  try {
    const host = new URL(rpcUrl).hostname.toLowerCase();
    return host === "helius-rpc.com" || host.endsWith(".helius-rpc.com") || host.endsWith(".helius.dev");
  } catch {
    return /helius/i.test(rpcUrl);
  }
}
