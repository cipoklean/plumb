# Plumbline Chain — Track 01 (Miners) Submission Pack (Mission 14: Web3 Native & DeFi)

**Active Registration:** `Reg #6355` · slug `plumbline-chain` · `activation_status: active` · `routable: true` · `warnings: None`  
**Owner & Fee Wallet:** `0x51b0228bd9B8BF78CEDB11Cb485BA9F80cCf4655`  
**Active Intents (3):** `VALIDATOR_PERFORMANCE_VERIFY_GENERAL`, `GAS_PRICE_GENERAL`, `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`  
**Live Endpoint:** `https://hermes-node.tail007e79.ts.net:8443`  
**Pinned YAML (`02d99c4`):** `https://raw.githubusercontent.com/cipoklean/plumb/02d99c4d74f4ca25815f9c81bb7bb91f006d8360/miners/plumbline-chain.yaml`

---

## 1. GitHub Mission 14 (`telegraphprotocol/bounties#202`) — `/claim`

```text
/claim Track 01 (Miner) — Plumbline Chain (Reg #6355, slug `plumbline-chain`, active)

Verified-correct on-chain intelligence miner serving 3 active Web3/DeFi intents directly from public ground truth with SHA-256 evidence digests and deterministic `intent_mapping` (`mapping: "code"`):
- `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` (beacon state, handles 0x02 consolidated >32 ETH validators like #206/#2404200 and slashed zero-balance #1731581)
- `GAS_PRICE_GENERAL` (multi-RPC quorum across 16 EVM chains + EIP-1559 + native-token USD transfer cost)
- `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` (exact BigInt `totalSupply()` keyed by chain & contract, bare-address chain resolution)

Paired with a Mission 14 preflight CLI (`scripts/preflight.mjs`) and 4-hourly cross-source correctness harness (`npm run selftest`).
Repo: https://github.com/cipoklean/plumb
```

---

## 2. GitHub Mission 14 (`telegraphprotocol/bounties#202`) — `/submit`

```text
/submit Track 01 (Miner) — Plumbline Chain (Reg #6355, active)

- **Repo:** https://github.com/cipoklean/plumb
- **Registration ID / Slug:** `#6355` / `plumbline-chain` (`activation_status: active`, `routable: true`, `warnings: None`)
- **Wallet / Fee Address:** `0x51b0228bd9B8BF78CEDB11Cb485BA9F80cCf4655` ($0.01 floor)
- **On-chain Txs (Ethereum Sepolia):**
  - Registration: `0x0062d5b4e5df9c8cdd984ee19d64b3838bd3a9739a7842678b055960e1561491` (block `12287526`)
  - 3-intent expansion (`updateMiner`): `0xd16bf5254de3cad263da6306662d1e93d0bd772ed085a620d4ce75cb6021fd47` (block `12287598`)
- **Live endpoint:** `https://hermes-node.tail007e79.ts.net:8443` (systemd + Tailscale Funnel, structured access logging)
- **Pinned YAML:** `https://raw.githubusercontent.com/cipoklean/plumb/02d99c4d74f4ca25815f9c81bb7bb91f006d8360/miners/plumbline-chain.yaml`
- **Active Routable Intents (3):** `VALIDATOR_PERFORMANCE_VERIFY_GENERAL`, `GAS_PRICE_GENERAL`, `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`

### Problem solved (verified in bounties tracker)
Open issues document paying miners returning wrong answers on intents with free, authoritative ground truth:
- #252: validator miner reports consolidated 314 ETH validator #206 as 32 ETH
- #243: rank-1 gas miner returns HTML error pages and bills the caller
- #253: token supply miner answers USDT with USDC and cannot isolate chains

Plumbline reads public ground truth directly (Beacon API, multi-RPC quorum across 16 EVM chains, direct `eth_call` with exact BigInt scaling), returns compact (<950 char) canonical responses with `evidence_sha256` and exact source URLs, and refuses unsupported or ambiguous inputs cleanly (`signal_status: "error"`) so callers are never billed for guesses.

### Companion Consumer Workflow (Mission 14 Route 1)
`scripts/preflight.mjs` consumes Plumbline (directly or via `telegraph-purse` paid asks) to produce deterministic `PASS / HOLD / REJECT` staking and token preflight verdicts — including consolidated #206 (`PASS`), slashed #1731581 (`REJECT`), Polygon USDT (`PASS`), and unsupported-chain refusal (`HOLD`).

### Verification & Evidence
- Node status verifiable live: `GET https://devnode.telegraphprotocol.com/api/miners/6355` (`activation_status: active`, `routable: true` on all 3 intents)
- Offline unit tests (`npm test`): 10/10 pass
- Local validation simulation (`npm run evalsim`): 28/28 pass (plus 9/9 additional EVM gas chains live-tested)
- Static ERC-20 registry on-chain verification: 55/55 contracts verified live
- 4-hourly cross-source cron (`evidence/correctness-log.md`): 83/84 (98.8%) verified against independent second sources across 7 timestamped runs (Dec 6–7)
- Comparative scoreboard: `evidence/comparative-scoreboard.md`
```
