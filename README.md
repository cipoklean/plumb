# Plumbline — the Telegraph miner that is verifiably correct

> Telegraph has plenty of supply. What it measurably lacks is *correct* supply:
> the public issue tracker documents miners billing for HTML error pages,
> reporting a 314 ETH consolidated validator as 32 ETH, marking a slashed
> zero-balance validator as healthy, and answering USDT supply questions with
> USDC or the wrong chain. Every one of those intents has free, public,
> authoritative ground truth. Plumbline reads that ground truth directly, hashes
> the raw evidence with SHA-256 on every response, declares deterministic
> `intent_mapping` for Telegraph's code-mapping path, and runs a 4-hourly
> cross-source correctness harness anyone can re-run.

- **Track:** Hackathon Season II, Track 01 (Miners / Supply)
- **Version:** `v0.3.1`
- **Active Registration:** **`Reg #6355`** / slug **`plumbline-chain`** (`activation_status: active`, `routable: true`, `warnings: None`, wallet `0x51b0228bd9B8BF78CEDB11Cb485BA9F80cCf4655`)
- **Active Intents (5):** `VALIDATOR_PERFORMANCE_VERIFY_GENERAL`, `GAS_PRICE_GENERAL`, `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`, `WALLET_BALANCE_CHECK_GENERAL`, `TVL_LOOKUP_GENERAL` *(HTTP `/v1/token-holders` is also implemented and tested locally, intentionally left undeclared on `#6355`)*
- **Live Public Endpoint:** `https://hermes-node.tail007e79.ts.net:8443`
- **Miner Descriptor:** `miners/plumbline-chain.yaml` in this repository
- **Evidence:** [evidence/correctness-log.md](evidence/correctness-log.md) · [evidence/comparative-scoreboard.md](evidence/comparative-scoreboard.md)

## Why This Matters

The failure modes Plumbline fixes are documented, paid, and billed in the protocol's own tracker:

- [bounties#252](https://github.com/telegraphprotocol/bounties/issues/252) — a validator miner reports consolidated validator #206 (314+ ETH, `0x02` credentials) as 32 ETH every time because it assumes instead of reading `effective_balance`.
- [bounties#243](https://github.com/telegraphprotocol/bounties/issues/243) — the rank-1 gas miner answers with HTML error pages and still bills the caller.
- [bounties#253](https://github.com/telegraphprotocol/bounties/issues/253) — a token supply miner answers USDT with USDC's supply and cannot isolate chains.
- Live probe evidence (`telegraph-purse`, Dec 1): a paid validator miner marked slashed zero-balance validator #1731581 as healthy, contradicted by two independent beacon-chain readers.

## How It Works

```
agent question ──► Telegraph node ──► miners/plumbline-chain.yaml (intent_mapping -> canonical params)
                                           │
                                           ▼
                               Plumbline HTTP service (:8710 / Tailscale Funnel :8443)
                                           │
      ┌────────────────────────────────────┼──────────────────────────────────┐
      ▼                                    ▼                                  ▼
Beacon State API                   Multi-RPC Quorum                   Direct eth_call
(effective_balance in gwei         (eth_gasPrice across 16 EVM        (totalSupply + decimals
 & ETH, slashed, 0x02,             chains + EIP-1559 + native         + symbol via BigInt on
 execution addr, head slot)        token USD transfer cost)           explicit chain/contract)
      └────────────────────────────────────┼──────────────────────────────────┘
                                           ▼
          Compact JSON (<950 chars, inside MiniCheck 512-token window) + evidence_sha256
                                           │
                                           ▼
          4-hourly cron (npm run selftest) ──► independent 2nd source ──► evidence/correctness-log.md
```

## Architecture & Capability Mapping

| Module / Capability | Official Intent & Scored Field | What It Guarantees |
|---|---|---|
| `src/beacon.mjs` | `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` (`effective_balance` in `gwei`) | Exact beacon-chain state read for `0x01` regular, `0x02` consolidated (>32 ETH, e.g. #206 at 314 ETH and #2404200 at 103 ETH), slashed zero-balance (#1731581), and high-index/exponent-formatted indices; cites head slot & SHA-256 digest |
| `src/gas.mjs` | `GAS_PRICE_GENERAL` (`gas_price_gwei`, `transfer_fee_usd`, `chain`, `as_of`) | Multi-RPC median quorum across **16 EVM chains** (Ethereum, Base, Polygon, Arbitrum, Optimism, BSC, Avalanche, Linea, Scroll, Gnosis, zkSync Era, Celo, Mantle, Sonic, Sepolia, Base Sepolia) + EIP-1559 breakdown + native-token USD transfer cost |
| `src/token.mjs` (`tokenSupply`) | `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` (`total_supply` in whole tokens) | Direct `eth_call` `totalSupply()` + `decimals()` + `symbol()` scaled with exact `BigInt` arithmetic, all reads pinned to one block; isolates contracts per chain (`ethereum:USDT` != `polygon:USDT`), resolves bare addresses unambiguously or refuses multi-chain collisions honestly |
| `src/wallet.mjs` (`walletBalance`) | `WALLET_BALANCE_CHECK_GENERAL` (`balance` in whole token units) | Native `eth_getBalance` or ERC-20 `balanceOf()`/`decimals()`/`symbol()` pinned to one block across 16 EVM chains; `.eth` ENS names resolved on-chain via the ENS registry (ensideas fallback) |
| `src/tvl.mjs` (`tvlLookup`) | `TVL_LOOKUP_GENERAL` (`tvl_usd`, `chain_tvl_usd` in USD) | DefiLlama protocol/chain TVL with parent-protocol aggregates and chain filters, plus summed DEX pool liquidity from DexScreener + GeckoTerminal for token contracts |
| `miners/plumbline-chain.yaml` | All 5 declared intents (`intent_mapping`) | Canonical request params (`validator_index`, `chain`, `token`, `address`, `protocol`) and output field paths; `warnings: None` on devnode |
| `src/server.mjs` | HTTP surface + `/health` | Structured JSON request logging, per-endpoint ok/error counters, `signal_status` error envelope, backward-compatible aliases + NL fallback |
| `scripts/preflight.mjs` | Companion Mission 14 consumer app | Turns Plumbline reads into deterministic `PASS / HOLD / REJECT` staking & token preflight decisions (`--direct` or `--telegraph` via `telegraph-purse`) |
| `test/self-test.mjs` | 4-hourly cross-source correctness harness | Re-reads answers against independent second sources and appends verifiable entries to `evidence/correctness-log.md` |

## Try It in 5 Minutes

```bash
git clone https://github.com/cipoklean/plumb.git && cd plumb
node src/server.mjs   # zero dependencies — Node 20+ only, listens on :8710
```

```bash
# Consolidated 0x02 validator >32 ETH (bounties#252)
curl "http://localhost:8710/v1/validator-performance?validator_index=206"

# Slashed zero-balance validator
curl "http://localhost:8710/v1/validator-performance?validator_index=1731581"

# Multi-RPC quorum gas price across 16 EVM chains + native USD transfer cost
curl "http://localhost:8710/v1/gas-price?chain=ethereum"
curl "http://localhost:8710/v1/gas-price?chain=linea"

# Chain-isolated exact BigInt token supply (bounties#253)
curl "http://localhost:8710/v1/token-supply?token=USDT%20on%20polygon"

# Wallet balance (native or ERC-20) with on-chain ENS resolution
curl "http://localhost:8710/v1/wallet-balance?address=vitalik.eth&chain=ethereum"

# DeFi TVL — protocol aggregate, chain filter, or token DEX liquidity
curl "http://localhost:8710/v1/tvl?protocol=Aave%20on%20Arbitrum"

# Run offline unit tests, 28-case live endpoint sim, preflight demo, and cross-source audit
npm test
npm run evalsim
npm run preflight:demo
npm run selftest
```

Live public endpoint: `https://hermes-node.tail007e79.ts.net:8443/health`

### Companion Preflight Gate & Market Scoreboard (Mission 14 / Track 01)

```bash
node scripts/preflight.mjs --demo                              # 4 scenarios (PASS / REJECT / PASS / HOLD)
node scripts/preflight.mjs --validator 206 --telegraph         # live paid check via Telegraph
node scripts/benchmark.mjs --telegraph --active-only --vs-market --write --miner plumbline-chain
```

## Safety, Privacy & Guardrails

1. **Read-only public chain state:** Plumbline holds no private keys, signs no transactions, and cannot spend funds.
2. **Evidence-class honesty:** Every response names its exact `source`, observation timestamp (`as_of`), and SHA-256 digest of the upstream payload (`evidence_sha256`).
3. **Never guess or fabricate:** Unsupported chains, multi-chain ambiguous bare addresses (e.g. `0x50c5…` which is DAI on Base and LYRA on Optimism), malformed validator IDs, or unavailable counts return `signal_status: "error"` (declared via `errors.status_path` in YAML) so callers are never billed for guesses.
4. **Precision integrity:** ERC-20 `totalSupply()` scaling uses exact `BigInt` division so 18-decimal high-supply tokens never suffer IEEE-754 float drift.

## Engineering Highlights (Verified)

- **Live Active Miner (`Reg #6355` / `plumbline-chain`, v0.3.1 — 5 active intents):**
  - Registration tx: `0x0062d5b4e5df9c8cdd984ee19d64b3838bd3a9739a7842678b055960e1561491` (Sepolia block `12287526`)
  - 3-intent expansion (`updateMiner`) tx: `0xd16bf5254de3cad263da6306662d1e93d0bd772ed085a620d4ce75cb6021fd47` (Sepolia block `12287598`); descriptor extended to 5 intents (`WALLET_BALANCE_CHECK_GENERAL`, `TVL_LOOKUP_GENERAL` added) in v0.3.x
  - Node status: `activation_status: "active"`, `warnings: None`; declared intents: Validator, Gas, Token Supply, Wallet Balance, TVL
  - Post-registration validation: `GAS_PRICE_GENERAL` and `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` **approved** (3/5 each); `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` graded 2/5 on its first attempt yet remains `routable` (validation of a live miner's update is advisory only — the paid epoch-137 scoreboard below shows 4/4 correct live answers, including both validator cases)
- **Zero npm dependencies:** standard-library Node.js 20+ (`node:http`, `node:crypto`, `fetch`, `node:test`).
- **Compact non-truncated responses (<950 chars):** scored fields appear at chars 170–244 so every answer fits completely inside MiniCheck's 512-token scoring window.
- **Test & sustained reliability counts:**
  - `npm test`: **27/27** offline behavioral unit tests pass
  - `npm run evalsim`: **28/28** live endpoint cases pass across 7+ chains (plus 9/9 additional gas chains live-tested)
  - Static ERC-20 registry on-chain verification: **55/55** contracts verified live
  - 4-hourly cron (`evidence/correctness-log.md`): **148/149 (99.3%)** verified across 13 independent timestamped runs (Dec 5–8)

## Repository Structure

```
plumb/
├── src/
│   ├── server.mjs      — HTTP server, structured access logging, /health metrics
│   ├── beacon.mjs      — Ethereum beacon-chain validator state verification
│   ├── gas.mjs         — Multi-RPC quorum gas oracle across 16 EVM chains + USD transfer cost
│   ├── token.mjs       — BigInt ERC-20 totalSupply(), bare-address chain probe, holder counts
│   ├── wallet.mjs      — Wallet native/ERC-20 balances, on-chain ENS resolution, NL param extraction
│   ├── tvl.mjs         — DefiLlama protocol/chain TVL + DEX pool liquidity lookups
│   └── rpc.mjs         — Zero-dependency JSON-RPC/REST failover, quorum, SHA-256 helper
├── miners/
│   ├── plumbline-chain.yaml           — Active 5-intent descriptor for Reg #6355
│   ├── plumbline-chain-bootstrap.yaml — Initial 1-intent bootstrap descriptor for Reg #6355
│   └── plumb.yaml                     — Full 4-intent descriptor (incl. /token-holders)
├── scripts/
│   ├── preflight.mjs   — Mission 14 PASS/HOLD/REJECT preflight CLI (--direct / --telegraph)
│   └── benchmark.mjs   — Ground-truth & live Telegraph comparative benchmark runner
├── test/
│   ├── unit.test.mjs   — 27 offline unit tests
│   ├── eval-sim.mjs    — 28-case live endpoint validation simulation
│   └── self-test.mjs   — 12-case independent second-source correctness audit (4h cron)
├── evidence/
│   ├── correctness-log.md         — Append-only 4-hourly cross-source audit trail
│   └── comparative-scoreboard.md  — Ground-truth comparative scoreboard
├── SUBMISSION.md       — Track 01 / Mission 14 submission pack
├── REGISTER.md         — On-chain registration runbook
└── docs/               — Mirrored Telegraph miner specification
```

## Local Development & Verification

```bash
npm test              # 27 offline unit tests
npm run evalsim       # 28-case live endpoint validation simulation (server must be running)
npm run preflight:demo # 4-scenario Mission 14 preflight gate demo
npm run selftest      # 12-case cross-source correctness audit (appends evidence/correctness-log.md)
node src/server.mjs   # start local server on :8710
```

Production deployment: systemd service `plumb-miner.service` behind Tailscale Funnel on `:8443`.
