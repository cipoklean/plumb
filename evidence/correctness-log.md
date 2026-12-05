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

