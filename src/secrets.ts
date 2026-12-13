/**
 * Keep API keys / tokens out of Telegram replies and shared logs.
 * Hackathon judges and bot users must never see live credentials.
 */

import { redactRpcUrlForLog } from "./attribution.js";
import { config } from "./config.js";

function heliusApiKeyFromConfig(): string | null {
  try {
    return new URL(config.solanaRpcUrl).searchParams.get("api-key");
  } catch {
    const match = config.solanaRpcUrl.match(/[?&]api-key=([^&]+)/i);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  }
}

/** Exact secret values currently loaded in process env (when long enough to be unique). */
function knownSecretValues(): string[] {
  const values = [
    config.telegramBotToken,
    config.coingeckoApiKey,
    heliusApiKeyFromConfig(),
  ].filter((value): value is string => typeof value === "string" && value.trim().length >= 8);
  return [...new Set(values.map((value) => value.trim()))];
}

/**
 * Strip credentials from arbitrary text (error messages, URLs, headers).
 * Safe to run on every user-facing error string.
 */
export function redactSecretsInText(text: string): string {
  let out = text;

  for (const secret of knownSecretValues()) {
    if (!secret) {
      continue;
    }
    out = out.split(secret).join("***");
    try {
      const encoded = encodeURIComponent(secret);
      if (encoded !== secret) {
        out = out.split(encoded).join("***");
      }
    } catch {
      // ignore encode failures
    }
  }

  out = out.replace(
    /([?&](?:api[-_]?key|apikey|access_token|token|secret|auth)=)[^&\s"'<>\\]+/gi,
    "$1***",
  );
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._\-+=/]+/gi, "$1***");
  out = out.replace(/(x-cg-pro-api-key["']?\s*[:=]\s*["']?)[^"'\s&,}]+/gi, "$1***");
  // Telegram bot tokens: <bot_id>:<secret>
  out = out.replace(/\b\d{6,12}:[A-Za-z0-9_-]{20,}\b/g, "***");

  out = out.replace(/https?:\/\/[^\s"'<>\\]+/gi, (url) => {
    if (/api[-_]?key=|apikey=|access_token=|token=/i.test(url) || /helius/i.test(url)) {
      return redactRpcUrlForLog(url);
    }
    return url;
  });

  return out;
}

/**
 * Error text safe to show a Telegram user.
 * Prefer this over raw `err.message` in every `ctx.reply` / `answerCbQuery`.
 */
export function formatErrorForUser(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const cleaned = redactSecretsInText(raw).replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return "Something went wrong. Try again in a moment.";
  }
  // Cap length so alert popups / replies stay readable and don't dump stack noise.
  if (cleaned.length > 350) {
    return `${cleaned.slice(0, 347)}...`;
  }
  return cleaned;
}

/** Server logs may still be shared in screenshots — keep the same redaction. */
export function formatErrorForLog(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return redactSecretsInText(raw);
}
