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
- **Source release:** `v0.3.11` (26 Dec 2026 UTC) — versioned separately from any running deployment. Running endpoint health: `https://hermes-node.tail007e79.ts.net:8443/health`
- **v0.3.9/0.3.10 note:** the scored `answer` text now carries the facts the evaluation reference contains and no more — TVL: value + scope + source + read time (chain spread, category, 1d/7d change moved to response fields); gas: gwei, exact wei, base fee, priority tip; native wallet (0.3.10): the exact wei and the read method (`read via direct JSON-RPC eth_getBalance`). Token-supply and validator answers already matched their references and are unchanged. Numbers, routes and all other fields are untouched; every wording was verified to score higher against the released evaluator foundation (`cmd/adapterexec` + the champion adapter) before release — the wallet change beat the old wording on all 12 real wallet pool rows.
- **Active Registration:** **`Reg #6355`** / slug **`plumbline-chain`** (`activation_status: active`, `routable: true`, wallet `0x51b0228bd9B8BF78CEDB11Cb485BA9F80cCf4655`)
- **Active Intents (5):** `VALIDATOR_PERFORMANCE_VERIFY_GENERAL`, `GAS_PRICE_GENERAL`, `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`, `WALLET_BALANCE_CHECK_GENERAL`, `TVL_LOOKUP_GENERAL` *(HTTP `/v1/token-holders` is also implemented and tested locally, intentionally left undeclared on `#6355`)*
- **Live Public Endpoint:** `https://hermes-node.tail007e79.ts.net:8443`
- **Miner Descriptor:** `miners/plumbline-chain.yaml` in this repository
- **Evidence:** [evidence/correctness-log.md](evidence/correctness-log.md) · [evidence/comparative-scoreboard.md](evidence/comparative-scoreboard.md)

## Hackathon Record: Part I and Part II

Season II ran in two parts. This repository holds the miner built in Part I and
the upgrade shipped in Part II; both are the same on-chain registration, `#6355`.

### Part I — built and registered the miner (5–16 Dec 2026)

- Built Plumbline v0.1 as a zero-dependency Node service and registered it on
  Sepolia as `plumbline-chain` (`#6355`, registration tx
  `0x0062d5b4e5df…`, block `12287526`) with the one-intent bootstrap descriptor,
  `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`.
- Expanded the same registration to three intents with an `updateMiner` call
  (tx `0xd16bf5254de3…`, block `12287598`), adding
  `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` and `GAS_PRICE_GENERAL`.
- Targeted the failures the protocol's own tracker billed for: a consolidated
  `0x02` validator (#206) reported as 32 ETH, slashed zero-balance validator
  #1731581 reported as healthy, gas questions answered with HTML error pages,
  and USDT supply answered with USDC or the wrong chain.
- Shipped the verification machinery still used today: the 18-case evaluation
  simulation (now 28 cases), the 4-hourly cross-source self-test that appends to
  `evidence/correctness-log.md` (148/149 agreeing reads across 13 runs, 5–8 Dec),
  the paid comparative scoreboard (4/4 verified, epoch 137, $0.10 spent), and the
  Mission 14 preflight CLI.
- Part I work in sibling repositories is frozen and is not re-submitted here: the
  DNS-over-HTTPS truth sources, the `CRYPTO_PRICE` comparator and the 149
  evaluation-pool rows in
  [telegraph-evaluator](https://github.com/cipoklean/telegraph-evaluator), and the
  capped-purse agent app in
  [telegraph-purse](https://github.com/cipoklean/telegraph-purse). The three Part I
  evaluator adapters were rejected and deregistered (`#1057` 8/15, `#1143` 14/21,
  `#1278` 10/21 against a 13/21 foundation); a baseline freeze recorded on
  16 Dec 2026 pins the frozen commits and evaluation-row hashes.

### Part II — upgraded the same miner (17 Dec 2026 – 1 Jan 2027)

- `v0.3.0` (17 Dec) through `v0.3.11` (26 Dec): `WALLET_BALANCE_CHECK_GENERAL` and
  `TVL_LOOKUP_GENERAL` added, gas quorum widened to 38 EVM chains plus Starknet,
  exact-wei wallet answers, parent-aware TVL resolution, and the 26 Dec
  chain-alias fix for TVL lookups (`e88ceda`).
- The descriptor gained the required top-level input and output schemas
  (`a47d20a`), and every answer carries `signal_status` with an honest
  `not_served` decline instead of a fabricated number.
- The EDGAR filings companion miner `plumbline-edgar` (`#6392`) reuses the same
  evidence style and is approved and routable.
- Added `.github/workflows/external-health.yml` and `scripts/external-canary.sh`,
  so an off-host runner probes all five capabilities plus health every 15 minutes.
- Part II work in the sibling repository: eight independent miner services in
  [plumb-services](https://github.com/cipoklean/plumb-services), registered as
  `#7058`–`#7061` and `#7304`–`#7307`.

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
(effective_balance in gwei         (eth_gasPrice across 38 EVM        (totalSupply + decimals
 & ETH, slashed, 0x02,             chains + EIP-1559 + native         + symbol via BigInt on
 execution addr, head slot)        token USD transfer cost)           explicit chain/contract)
      └────────────────────────────────────┼──────────────────────────────────┘
                                           ▼
          JSON answer + evidence_sha256 (check signal_status separately from HTTP status)
                                           │
                                           ▼
          4-hourly cron (npm run selftest) ──► independent 2nd source ──► evidence/correctness-log.md
```

## Architecture & Capability Mapping

| Module / Capability | Official Intent & Scored Field | What It Guarantees |
|---|---|---|
| `src/beacon.mjs` | `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` (`effective_balance` in `gwei`) | Exact beacon-chain state read for `0x01` regular, `0x02` consolidated (>32 ETH, e.g. #206 at 314 ETH and #2404200 at 103 ETH), slashed zero-balance (#1731581), and high-index/exponent-formatted indices; cites head slot & SHA-256 digest |
| `src/gas.mjs` | `GAS_PRICE_GENERAL` (`gas_price_gwei`, `transfer_fee_usd`, `chain`, `as_of`) | Multi-RPC median quorum across **38 EVM chains** (Ethereum, Base, Polygon, Arbitrum, Optimism, BSC, Avalanche, Linea, Scroll, Gnosis, zkSync Era, Celo, Mantle, Sonic, Sei, Mode, Unichain, Berachain, HyperEVM, Monad, Fantom, Cronos, Moonbeam, Kava, opBNB, Polygon zkEVM, Taiko, World Chain, Ink, Soneium, Abstract, Metis, Manta, Core, Fraxtal, Zora, Sepolia, Base Sepolia — every addition verified live against a keyless public RPC) plus **Starknet** (`starknet_getBlockWithTxHashes`) + EIP-1559 breakdown + native-token USD transfer cost |
| `src/token.mjs` (`tokenSupply`) | `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` (`total_supply` in whole tokens) | Direct `eth_call` `totalSupply()` + `decimals()` + `symbol()` scaled with exact `BigInt` arithmetic, all reads pinned to one block; isolates contracts per chain (`ethereum:USDT` != `polygon:USDT`), resolves bare addresses unambiguously or refuses multi-chain collisions honestly |
| `src/wallet.mjs` (`walletBalance`) | `WALLET_BALANCE_CHECK_GENERAL` (`balance` in whole token units) | Native `eth_getBalance` or ERC-20 `balanceOf()`/`decimals()`/`symbol()` pinned to one block across the EVM chains, plus Solana native SOL and USDC/USDT SPL balances; `.eth` ENS names resolved on-chain via the ENS registry (ensideas fallback) |
| `src/tvl.mjs` (`tvlLookup`) | `TVL_LOOKUP_GENERAL` (`tvl_usd`, `chain_tvl_usd` in USD) | DefiLlama protocol/chain TVL with parent-protocol aggregates and chain filters, plus summed DEX pool liquidity from DexScreener + GeckoTerminal for token contracts |
| `miners/plumbline-chain.yaml` | All 5 declared intents (`intent_mapping`) | Canonical request params (`validator_index`, `chain`, `token`, `address`, `protocol`) and output field paths |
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

# Multi-RPC quorum gas price across 38 EVM chains + Starknet + native USD transfer cost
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
node scripts/preflight.mjs --demo                              # 4 preflight gate scenarios (decisions depend on live evidence)
node scripts/preflight.mjs --validator 206 --direct            # live validator preflight decision, no paid calls
```

Paid mode requires a compatible Telegraph Purse build that enforces explicit routing and distinguishes unknown costs. Do not use a legacy build: configured pins may silently override ranked selection. No paid calls are needed for the walkthrough.

## Safety, Privacy & Guardrails

1. **Read-only public chain state:** Plumbline holds no private keys, signs no transactions, and cannot spend funds.
2. **Evidence-class honesty:** Every response names its exact `source`, observation timestamp (`as_of`), and SHA-256 digest of the upstream payload (`evidence_sha256`).
3. **Three outcomes, never a fabricated number:** Every request ends as **answered** (verified value), **honest decline** (HTTP 200, `signal_status:"ok"`, `status:"not_served"`, confidence 0, scored fields explicitly `null`, plus a truthful explanation — e.g. Bitcoin has no gas so the answer carries real sat/vB fee rates instead of a made-up gwei figure) or **error** (`signal_status:"error"` for malformed input: bad addresses, conflicting scopes/aliases, multiple assets, missing parameters, upstream outages). Well-formed questions outside served coverage — unknown tokens/protocols, non-EVM chains, cross-chain aggregate asks — decline rather than error or guess. Check `signal_status` and `status` separately from HTTP status; payment terms are determined by the caller and Telegraph.
4. **Default-chain disclosure:** a token or wallet question without a chain is answered on ethereum (or the token's canonical home chain) with `chain_inferred:true` and `chain_basis` in the body — explicit scopes always win and conflicting scopes stay errors. Native coins (ETH, BTC, SOL, …) and unsupported chains are honest declines, never fabricated supplies. Dynamic (indexer-searched) token resolution accepts only market-priced exact matches, prefers an Ethereum contract, ranks other chains by holder count, and is disclosed as `resolution:"dynamic_indexer"` with confidence 0.85 when no chain was named; a chain-scoped match without a market price is a decline that names the contract instead of a supply; TVL resolution uses the DefiLlama parent catalogue, previousNames and a dominance-checked fuzzy pass, and scores the current `/tvl` figure.
5. **Precision integrity:** ERC-20 `totalSupply()` scaling uses exact `BigInt` division so 18-decimal high-supply tokens never suffer IEEE-754 float drift.
6. **Opt-in private request journal:** when the operator sets `REQUEST_JOURNAL_PATH`, the server appends one JSON line per `/v1` request to that local file — timestamp, request id, path, raw request parameters, result class and compact answer fields. The file is created `0600`, rotated once at 5 MB, never exposed over HTTP or `/health`, and journal failures never affect requests. When unset there is zero behaviour change.

## Engineering Highlights (Verified)

- **Live Active Miner (`Reg #6355` / `plumbline-chain`, v0.3.11 source release — 5 declared intents):**
  - Registration tx: `0x0062d5b4e5df9c8cdd984ee19d64b3838bd3a9739a7842678b055960e1561491` (Sepolia block `12287526`)
  - 3-intent expansion (`updateMiner`) tx: `0xd16bf5254de3cad263da6306662d1e93d0bd772ed085a620d4ce75cb6021fd47` (Sepolia block `12287598`); descriptor extended to 5 intents (`WALLET_BALANCE_CHECK_GENERAL`, `TVL_LOOKUP_GENERAL` added) in v0.3.x
  - Node status: `activation_status: "active"`; declared intents: Validator, Gas, Token Supply, Wallet Balance, TVL
  - Validation grades change as the node re-scores a live miner; the authoritative state is `GET https://devnode.telegraphprotocol.com/api/miners/6355/validation`. As of 20 Dec 2026, after an `updateMiner` re-validation, `WALLET_BALANCE_CHECK_GENERAL` and `TVL_LOOKUP_GENERAL` moved to **approved** (passed 4/4 and 4/5; previously rejected on the pre-fix build), `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` and `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` are **approved**, and `GAS_PRICE_GENERAL` was re-queued. All five intents stay **routable** throughout. The EDGAR capability (plumbline-edgar, Reg #6392) is **approved** and routable. No grade not shown by the live API is claimed here.
- **Zero npm dependencies:** standard-library Node.js 20+ (`node:http`, `node:crypto`, `fetch`, `node:test`).
- **Exact decimal fields:** Use `total_supply_exact` or `balance_exact` for exact decimal values; JSON numbers can lose precision.
- **Test & sustained reliability counts:**
  - `node --test test/*.test.mjs`: **116/116** offline behavioral unit tests pass
  - `npm run evalsim`: 28/28 live endpoint cases — **historical** result, not verified on the v0.3.10 source release
  - Static ERC-20 registry on-chain verification: 55/55 — **historical** result, not verified on the v0.3.10 source release
  - 86 registry entries added in v0.3.8 were generated by `scripts/registry-candidates.mjs` (indexer holder-dominance rule, then on-chain `symbol()`/`decimals()` read per entry; 17 candidates skipped for lack of evidence)
  - 4-hourly cron (`evidence/correctness-log.md`): **148/149 (99.3%)** verified across 13 independent timestamped runs (Dec 5–8)


## External Canary (off-host monitoring)

`scripts/external-canary.sh` is a portable bash probe (curl + jq only, normal
public DNS) that exercises all five declared plumbline-chain capabilities plus
both health endpoints, the EDGAR Apple archive path, a punctuated `10-K.`
period, and the error-refusal envelope. It exits non-zero on any contract
breach and optionally pings a heartbeat URL.

**GitHub workflow:** `.github/workflows/external-health.yml` runs the exact
same script at off-peak minutes `7,22,37,52 * * * *` (plus manual
`workflow_dispatch`). Base URLs come from repo variables
(`CANARY_PLUMB_URL`/`CANARY_EDGAR_URL`); the optional `HEALTHCHECK_URL` secret
is passed straight to curl and never logged.

**Separate-host cron (recommended):** run the canary from a host outside both
the miner host and the GitHub runner fleet, so a runner or funnel outage is
itself detected:

```cron
7,22,37,52 * * * * PLUMB_URL=https://example:8443 EDGAR_URL=https://example/edgar HEALTHCHECK_URL=https://hc-ping.com/<uuid> /path/to/external-canary.sh >> /var/log/plumb-canary.log 2>&1
```

The workflow also checks pushes to main that change the workflow or probe. Missed-heartbeat notification requires a configured external service and HEALTHCHECK_URL.

**Missed-heartbeat setup:** with a dead man's switch service (e.g.
healthchecks.io), the ping URL only fires on success (`/fail` on probe
failure), so a crashed canary host — which never pings at all — raises a
missed-heartbeat alert rather than a false pass.

**Test drill:** verify the alerting path end-to-end before relying on it:
(1) run the script once by hand and confirm the heartbeat arrives;
(2) point `PLUMB_URL` at a dead port, confirm exit 1 and a `/fail` ping;
(3) comment out the cron line for one cycle and confirm the missed-heartbeat
alert fires. Never point the drill at real on-call alerts — use a dedicated
test check.

## Repository Structure

```
plumb/
├── src/
│   ├── server.mjs      — HTTP server, structured access logging, /health metrics
│   ├── beacon.mjs      — Ethereum beacon-chain validator state verification
│   ├── gas.mjs         — Multi-RPC quorum gas oracle across 38 EVM chains + Starknet + USD transfer cost
│   ├── token.mjs       — BigInt ERC-20 totalSupply(), bare-address chain probe, holder counts
│   ├── wallet.mjs      — Wallet native/ERC-20 balances, on-chain ENS resolution, NL param extraction
│   ├── tvl.mjs         — DefiLlama protocol/chain TVL + DEX pool liquidity lookups
│   └── rpc.mjs         — Zero-dependency JSON-RPC/REST failover, quorum, SHA-256 helper
├── miners/
│   ├── plumbline-chain.yaml           — Active 5-intent descriptor for Reg #6355
│   └── plumb.yaml                     — Full 4-intent descriptor (incl. /token-holders)
├── scripts/
│   ├── preflight.mjs   — Mission 14 PASS/HOLD/REJECT preflight CLI (--direct / --telegraph)
│   ├── benchmark.mjs   — Ground-truth & live Telegraph comparative benchmark runner
│   ├── external-canary.sh — off-host contract probe for all five intents, EDGAR and health
│   ├── tls-monitor.sh  — local and public TLS/latency probe used by the systemd timer
│   └── registry-candidates.mjs — one-off 0.3.8 token-registry generator (not in the test suite)
├── test/
│   ├── unit.test.mjs   — 116 offline unit tests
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
node --test test/*.test.mjs  # 116 offline unit tests (self-test.mjs/eval-sim.mjs are live integrations, not unit tests)
npm run evalsim       # 28-case live endpoint validation simulation (server must be running)
npm run preflight:demo # 4-scenario Mission 14 preflight gate demo
npm run selftest      # 12-case cross-source correctness audit (appends evidence/correctness-log.md)
node src/server.mjs   # start local server on :8710
```

Production deployment: systemd service `plumb-miner.service` behind Tailscale Funnel on `:8443`.
