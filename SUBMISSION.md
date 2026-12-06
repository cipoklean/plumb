# Plumbline — Track 01 (Miners) Submission Pack (Mission 14: Web3 Native & DeFi)

Ready-to-paste submission copy once Reg #6352 clears `TOKEN_HOLDER_COUNT_GENERAL` → `active` and we run `node scripts/benchmark.mjs --telegraph --vs-market --write`.

---

## 1. GitHub Mission 14 (`telegraphprotocol/bounties#202`) — `/claim`

```text
/claim Track 01 (Miner) — Plumbline (Reg #6352, slug `plumbline`)

Verified-correct on-chain intelligence miner serving 4 active Web3/DeFi intents directly from public ground truth with SHA-256 evidence digests and deterministic `intent_mapping` (`mapping: "code"`):
- `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` (beacon state, handles 0x02 consolidated >32 ETH validators like #206 and slashed zero-balance #1731581)
- `GAS_PRICE_GENERAL` (2-RPC quorum across 7 EVM chains + EIP-1559 + native-token USD transfer cost)
- `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` (exact BigInt `totalSupply()` keyed by chain & contract)
- `TOKEN_HOLDER_COUNT_GENERAL` (Blockscout v2 + GeckoTerminal + Ethplorer across 7 chains)

Paired with a thin on-chain preflight CLI (`scripts/preflight.mjs`) and cross-source correctness harness (`npm run selftest`) backed by `telegraph-purse`.
Repo: https://github.com/cipoklean/plumb
```

---

## 2. GitHub Mission 14 (`telegraphprotocol/bounties#202`) — `/submit`

*(Fill in the `[LIVE PAID RECEIPTS]` line immediately after Reg #6352 flips to `active` and we run `node scripts/benchmark.mjs --telegraph --vs-market --write`.)*

```text
/submit Track 01 (Miner) — Plumbline (Reg #6352)

- **Repo:** https://github.com/cipoklean/plumb
- **Registration ID / Slug:** `#6352` / `plumbline` (wallet `0x23f248e13975cFf9cf7DF7fa748Ab2f1212e887A`, $0.01 floor)
- **Live endpoint:** `https://hermes-node.tail007e79.ts.net:8443` (systemd + Tailscale Funnel, structured access logging)
- **YAML (pinned):** `https://raw.githubusercontent.com/cipoklean/plumb/3cb171a466779f685bd5250d94dfc3543b424c5c/miners/plumb.yaml` (zero schema warnings, deterministic `intent_mapping` on all 4 intents)
- **Intents served:** `VALIDATOR_PERFORMANCE_VERIFY_GENERAL`, `GAS_PRICE_GENERAL`, `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`, `TOKEN_HOLDER_COUNT_GENERAL`

### Problem solved (verified in bounties tracker)
Open issues document paying miners returning wrong answers on intents with free, authoritative ground truth:
- #252: validator miner reports consolidated 314 ETH validator #206 as 32 ETH
- #243: rank-1 gas miner returns HTML error pages and bills the caller
- #253: token supply miner answers USDT with USDC and cannot isolate chains
- #209: holder-count miner returns ~9.59M for every token

Plumbline reads public ground truth directly (Beacon API, 2-RPC quorum, direct `eth_call` with BigInt scaling, Blockscout v2 + GeckoTerminal + Ethplorer), returns canonical scored fields plus `evidence_sha256` and exact source URLs, and refuses unsupported inputs cleanly (`signal_status: "error"`) so callers are never billed for guesses.

### Companion Consumer Workflow (Mission 14 Route 1)
`scripts/preflight.mjs` consumes Plumbline (directly or via `telegraph-purse` paid asks) to produce deterministic `PASS / HOLD / REJECT` staking and token preflight verdicts — including consolidated #206 (`PASS`), slashed #1731581 (`REJECT`), Polygon USDT (`PASS`), and unsupported-chain refusal (`HOLD`).

### Verification & Evidence
- Offline unit tests (`npm test`): 9/9 pass
- Local validation simulation (`npm run evalsim`): 28/28 pass across all 4 intents & 7 EVM chains
- Static ERC-20 registry on-chain verification: 55/55 contracts verified live
- Continuous cross-source self-test (`npm run selftest`, running every 4h via cron): 12/12 verified against independent second sources in `evidence/correctness-log.md`
- Comparative benchmark scoreboard: `evidence/comparative-scoreboard.md` — [INSERT LIVE PAID RECEIPT SUMMARY AFTER ACTIVATION]
```

---

## 3. Anjoman Form Fields (`anjoman.ai/dashboard/submit` → Track: `MINER`)

- **Project Name:** `Plumbline — Verified Chain Truth Miner`
- **GitHub URL:** `https://github.com/cipoklean/plumb`
- **Access URL:** `https://hermes-node.tail007e79.ts.net:8443`
- **Missions:** `web3-defi`, `asset-management`, `institutional-markets`
- **Contact:** `Cipoklean` · `aghaziedavid@gmail.com` · Discord `cipoklean`
- **Public Summary:**
  > Plumbline (Reg #6352) is a zero-dependency Telegraph miner serving four high-value on-chain intents (`VALIDATOR_PERFORMANCE_VERIFY_GENERAL`, `GAS_PRICE_GENERAL`, `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`, `TOKEN_HOLDER_COUNT_GENERAL`) directly from verifiable public ground truth. Built specifically to eliminate documented incumbent failures (#252 consolidated 0x02 validators misreported as 32 ETH, #243 HTML gas pages, #253 cross-chain/wrong-token supply confusion, #209 hardcoded holder counts), every answer declares deterministic `intent_mapping`, returns exact canonical scored fields with a SHA-256 evidence digest and source URL, and is continuously cross-checked every 4 hours against independent second sources in an open correctness log. Paired with an on-chain preflight gate (`scripts/preflight.mjs`) wired to `telegraph-purse`.
- **How to Run:**
  > Prereqs: Node.js 20+ (zero npm dependencies).
  > 1. `git clone https://github.com/cipoklean/plumb.git && cd plumb`
  > 2. `npm test` (9 offline unit tests: parsers, BigInt scaling, ABI symbol decode, YAML contract, preflight policy)
  > 3. `node src/server.mjs` (starts HTTP miner on `:8710`)
  > 4. `npm run evalsim` (28 live test cases across all 4 intents & 7 EVM chains)
  > 5. `npm run preflight:demo` (4 Mission 14 preflight scenarios: consolidated #206 PASS, slashed #1731581 REJECT, Polygon USDT PASS, unsupported chain HOLD)
  > 6. `npm run selftest` (12-case independent second-source correctness audit appended to `evidence/correctness-log.md`)
  > Live endpoint: `https://hermes-node.tail007e79.ts.net:8443/health`
