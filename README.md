# SolStakePulse

Telegram bot that tracks **Solana native staking rewards** for one or more wallets. Built for the [Long Tail](https://superteam.fun/earn/hackathon/long-tail) hackathon (Consumer Apps track) by Coingecko API × Superteam.

**Try it:** [t.me/SolStakePulseBot](https://t.me/SolStakePulseBot) (private DM) · [GitHub](https://github.com/CryptoOpti5751/sol-stake-pulse-bot) · [Demo (X)](https://x.com/CryptoOpti5751/status/2132344371735327153)

Live SOL quotes from Coingecko Pro (preferred fiat/crypto, default USD), per-user wallet tracking, `/stakes` discovery, `/rewards` lifetime statements, and `/notify` alerts for epoch rewards and stake activate/deactivate.

## Setup

1. **Node.js 20+**
2. Create a Telegram bot with [@BotFather](https://t.me/BotFather) and copy the token.
3. Set a **Coingecko Pro / Analyst** key (`x-cg-pro-api-key`). Hackathon builders who already claimed a key can keep using it; otherwise use your own Pro/Analyst key.
4. Clone and install:

```bash
git clone https://github.com/CryptoOpti5751/sol-stake-pulse-bot.git
cd sol-stake-pulse-bot
npm install
```

5. Copy env and fill secrets (never commit `.env`):

```bash
cp env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | yes | BotFather token |
| `COINGECKO_API_KEY` | yes | CoinGecko Pro / Analyst key |
| `SOLANA_RPC_URL` | no locally; yes in prod | Leave **unset** locally to use public `https://api.mainnet-beta.solana.com`. Do not leave a placeholder `YOUR_HELIUS_API_KEY` in place — a fake URL skips the fallback. Production: real [Helius](https://www.helius.dev/) URL (`https://mainnet.helius-rpc.com/?api-key=…`) |
| `WALLET_DATA_DIR` | no | JSON stores and session caches (default `./data`) |
| `NOTIFY_POLL_INTERVAL_MS` | no | Notification poll interval in ms (default `60000`) |

## Run

```bash
# development (tsx)
npm run dev

# production
npm run build
npm start
```

Open **the bot you created with BotFather** in Telegram and send `/start` or `/price`. You should see the current SOL quote (USD by default) with Coingecko attribution. Change fiat with `/currency eur`.

To try the hosted instance instead, use [t.me/SolStakePulseBot](https://t.me/SolStakePulseBot) — not the BotFather bot you just made.

Wallet and staking commands (`/addwallet`, `/removewallet`, `/wallets`, `/currency`, `/summary`, `/validators`, `/stakes`, `/rewards`, `/notify`, `/forget`, and their buttons) only work in a **private DM**. `/start`, `/price`, `/guide`, `/help`, and `/epoch` work in groups.

## Commands

| Command | Behavior |
| --- | --- |
| `/start` | Getting-started walkthrough (4 steps) + live SOL price + topic buttons |
| `/guide` | Same walkthrough as `/start` without the price block |
| `/help` | Topic menu + full grouped command list |
| `/price` | Live SOL price from Coingecko Pro in your fiat |
| `/currency` | Show preferred fiat (default USD) |
| `/currency list` | List Coingecko-supported vs currencies |
| `/currency <code>` | Persist preferred fiat for this Telegram user |
| `/addwallet <solana_address>` | Validate base58 pubkey and store for this user |
| `/removewallet <solana_address>` | Stop tracking a wallet |
| `/wallets` | List this user’s tracked wallets |
| `/summary` | Wallets, total stake, fiat, notify on/off, last reward epoch |
| `/validators` | Validators you stake to (Vortex name + SOL + account count) |
| `/epoch` | Current Solana epoch, progress, ETA to next |
| `/stakes [solana_address] [options]` | Discover stake accounts; filters, sort, **Closed / historical**, **Export CSV**. See bullets below or `/stakes help` |
| `/rewards [solana_address]` | Lifetime inflation rewards with SOL + fiat then/now; filters, expand epoch, paging, **Export CSV** |
| `/notify [on\|off\|status]` | Enable, disable, or show staking notification status |
| `/notify quiet <start> <end>` | UTC quiet hours (state still updates); `/notify quiet off` |
| `/notify alerts …` | Toggle `reward`, `activated`, `deactivated`, `withdrawable`, `withdrawn` |
| `/forget` | Explain wipe; `/forget confirm` deletes this user’s stored data |
| `/cancel` | Cancel an in-progress `/rewards` filter prompt |

Telegram’s `/` menu is registered on launch via `setMyCommands`. Per-user JSON lives under `WALLET_DATA_DIR` (default `./data`, gitignored).

### `/stakes`

- Discovers stake accounts (staker or withdrawer) via `SOLANA_RPC_URL` (`@solana/web3.js`); up to 12 rows per wallet with Vortex validator names.
- Inline buttons: state filters (incl. **Closed / historical** from Vortex), sort, **Export CSV**.
- Examples: `/stakes` · `/stakes state:active sort:highest` · `/stakes state:closed` · `/stakes validator:Jito sort:validator` · `/stakes help`

### `/rewards`

- Lifetime authority rewards from free [Vortex](https://api.vx.tools/llms.txt) (`/stake/authority/rewards`, withdrawer then staker). Includes inactive/closed accounts. No Vortex API key.
- Statement layout: lifetime SOL, then date-first epochs with **was / now** fiat from Coingecko Pro.
- Buttons: **Show older/newer** (~15 epochs), **Filters**, **Expand epoch**, **Export CSV**.

### `/notify`

- `/notify on` polls saved wallets. First poll baselines steady stakes; later polls send epoch inflation rewards (SOL + Coingecko fiat now), activate/deactivate, **Ready to withdraw**, and **Stake withdrawn**.
- Quiet hours suppress Telegram sends (state still updates). Toggle alert types with `/notify alerts`.
- Activate/deactivate cards include validator name and wait ETAs from live slot timing.

## How Coingecko API is used

- **Now:** Coingecko Pro via `@coingecko/coingecko-typescript` (`environment: "pro"`, coin id `solana`):
  - `GET /simple/supported_vs_currencies` — powers `/currency list` and validates `/currency <code>`
  - `GET /simple/price` — current SOL in the user’s fiat for `/start`, `/price`, “fiat now” on `/rewards`, and reward notification amounts
  - `GET /coins/solana/market_chart/range` (daily) plus `/coins/solana/history` fallback — historical SOL in the user’s fiat for “fiat then” on `/rewards`
- **Base URL:** `https://pro-api.coingecko.com/api/v3`
- **Auth:** header `x-cg-pro-api-key` (from `COINGECKO_API_KEY` in `.env`)

## Attribution

Wherever a Coingecko price is shown (`/start`, `/price`, `/currency`, `/rewards`, reward notifications), the bot attributes: **[Data by Coingecko API](https://www.coingecko.com/)** (Telegram HTML hyperlink). Guide: https://brand.coingecko.com/resources/attribution-guide

Wherever Vortex rewards history is shown (`/rewards`), closed/historical `/stakes` rows appear, or Vortex validator names/filters appear on `/stakes`, the bot also attributes: **Rewards data by Vortex**.

Wherever Solana JSON-RPC results are shown (`/stakes`, `/validators`, `/epoch`, reward notifications), the bot attributes: **[RPC by Helius](https://www.helius.dev/)**. Brand kit: https://www.helius.dev/brand

Secrets (`TELEGRAM_BOT_TOKEN`, `COINGECKO_API_KEY`, Helius `api-key` in `SOLANA_RPC_URL`) stay in env vars only. Telegram error replies and server logs redact those values so bot users (and shared log screenshots) never see live keys.

## How Solana / Helius RPC is used

- Production `SOLANA_RPC_URL` is a **[Helius](https://www.helius.dev/)** mainnet JSON-RPC endpoint (`https://mainnet.helius-rpc.com/?api-key=…`). The public Solana RPC remains only a local/dev fallback when the env var is unset.
- Addresses are validated as base58 32-byte pubkeys before storage.
- `/stakes` (and `/validators` / `/summary` stake totals) use `@solana/web3.js` against that Helius RPC to discover stake accounts where the wallet is staker or withdrawer (active / activating / deactivating / inactive) and aggregates balances per wallet. Account rows resolve validator display names via free Vortex `/validators` (cached). Same-epoch activate+deactivate is classified as `inactive` (Solana stake semantics), not `activating`.
- `/epoch` reads live epoch progress and slot timing from the same Helius RPC (`getEpochInfo` / `getEpochSchedule` / `getRecentPerformanceSamples`).
- `/rewards` uses free Vortex `/stake/authority/rewards` (jsonl, lamports) for lifetime withdrawer/staker reward history, plus Vortex `/epoch` for epoch dates; CoinGecko Pro prices the displayed rows (not Helius).
- Background notifications re-use Helius stake discovery + RPC `getInflationReward` for newly completed epochs, comparing last-seen stake activation state to detect activate / deactivate / unstake. Activate wait ETAs use `activationEpoch` with the same slot-timing path; validator names on activate and deactivate alerts come from free Vortex `/validators` (cached; vote pubkey is remembered in notify snapshots so closed/withdrawn stakes can still be labeled). Deactivate wait ETAs use `deactivationEpoch` with live slot timing from Helius, phrased like wallets (`Withdrawable in ~N hours`). Same-epoch undelegate stays on the cooldown alert path until `currentEpoch > deactivationEpoch` so “Ready to withdraw” does not disagree with wallet countdowns.

## Branding

Bot avatar / logo (also used for Telegram BotFather `/setuserpic`):

<img src="assets/logo.png" alt="SolStakePulseBot logo" width="160" />

## Screenshots

**Start — live SOL price (Coingecko)**

<img src="assets/screenshot-start.png" alt="Start screen with CoinGecko SOL price" width="360" />

**Rewards — lifetime statement with fiat then/now**

<img src="assets/screenshot-rewards.png" alt="Lifetime rewards with was/now fiat" width="360" />

**Stakes — native Solana stake discovery**

<img src="assets/screenshot-stakes.png" alt="Stake summary across wallets" width="360" />

**Notify — epoch reward alert**

<img src="assets/screenshot-notify.png" alt="Epoch rewards notification with CoinGecko fiat" width="360" />

## Deploy (Railway)

The hosted bot is safe to share as long as secrets stay in Railway env vars and user data is on a volume. Tracked wallets, fiat, and notify state are keyed by Telegram user id.

1. Set `TELEGRAM_BOT_TOKEN`, `COINGECKO_API_KEY`, and a real `SOLANA_RPC_URL` (Helius mainnet URL with `api-key`).
2. Attach a **persistent volume** and set `WALLET_DATA_DIR` to the mount path (for example `/data`).
3. Smoke-test: private `/addwallet` works; the same command in a group is refused.
4. Share only [t.me/SolStakePulseBot](https://t.me/SolStakePulseBot). Testers should use a **private chat** and never paste seed phrases.

```text
Try SolStakePulseBot (private DM only):
1. Open https://t.me/SolStakePulseBot
2. /start
3. /addwallet <your_solana_address>
4. /stakes · /rewards · /notify on
```

## Project layout

```
assets/          # logo + README screenshots
docs/            # use cases and notes
src/             # Telegraf bot, CoinGecko, Solana/Helius, Vortex, stores
env.example      # required and optional env vars (no real keys)
LICENSE          # MIT
```

## Further reading

- [Use cases](docs/use-cases.md) — wallet-agnostic companion, cold storage, tax / records

## License

MIT
