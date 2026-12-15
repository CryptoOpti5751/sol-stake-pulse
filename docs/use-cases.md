# Use cases

## Wallet-agnostic companion

Any Solana address works — Phantom, Solflare, CLI, or elsewhere. The same Telegram UI covers `/price`, `/epoch`, `/rewards` (with `/currency`), and `/notify`, so new and experienced stakers get a consistent view without living in a block explorer.

## Cold storage

Track with the address only. Push updates via `/notify`, or pull status with `/stakes` and `/rewards` when you prefer not to get alerts — without unlocking or connecting the wallet.

## Tax / records

Staking rewards often sit on separate stake accounts, not just the wallet address. Multi-wallet lifetime history from `/rewards` exports to CSV so you can adapt the file for your own tax tooling and jurisdiction.
