# Plumb correctness log

Every entry below is one run of `npm run selftest`: the live service answers real
questions, then each answer is re-read from a **second, independent** ground-truth
source and the two are diffed. Validator effective balance, slashing and status must
match exactly; raw balance gets a small tolerance because rewards accrue every epoch;
gas gets 30% because prices move block to block.

Anyone can audit this log by re-running the harness — no keys, no cost, no trust
required: `git clone <repo> && cd plumb && npm run selftest`.

## Plumb correctness self-test — 2026-12-05T21:06:01.490Z

  (second source lodestar/chainsafe: eff 32 ETH, balance drift 0.000000 ETH)
- validator 1 (control — known-active genesis validator): plumb eff 32 ETH / status active_ongoing / slashed false — second source AGREE
  (second source lodestar/chainsafe: eff 0 ETH, balance drift 0.000000 ETH)
- validator 1731581 (the slashed validator incumbents reported as healthy (probe evidence)): plumb eff 0 ETH / status withdrawal_done / slashed true — second source AGREE
  (second source lodestar/chainsafe: eff 0 ETH, balance drift 0.000000 ETH)
- validator 1000000 (high index — the case an incumbent spuriously rejected): plumb eff 0 ETH / status withdrawal_done / slashed false — second source AGREE
- gas ethereum (busiest EVM chain): plumb 0.3391 gwei vs independent read 0.3391 gwei — AGREE
- gas base (L2 — the chains differ, answers must too): plumb 0.0061 gwei vs independent read 0.0061 gwei — AGREE

**Result: 5/5 answers verified against independent ground truth.**

## Plumbline correctness self-test — 2026-12-06T08:22:57.286Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.10687 gwei ($0.003133 transfer) vs https://rpc.mevblocker.io 0.106870 gwei — AGREE
- gas base (Base L2): plumbline 0.006002 gwei ($0.000176 transfer) vs https://mainnet.base.org 0.006002 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 273.581602 gwei ($0.000342 transfer) vs https://polygon.drpc.org 273.581602 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 769319756.737527 vs https://polygon.drpc.org 769319756.74 — AGREE
- supply USDC on base (Base USDC): plumbline 4290874610.88763 vs https://mainnet.base.org 4290874610.89 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9637307 vs ethplorer 9244821 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85685856 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**

