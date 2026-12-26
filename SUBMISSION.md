# Plumbline Chain — Track 01 (Miners) Submission Pack (Mission #202: Web3 Native & DeFi)

**Registration:** `Reg #6355` · slug `plumbline-chain` · `activation_status: active`
**Owner & Fee Wallet:** `0x51b0228bd9B8BF78CEDB11Cb485BA9F80cCf4655`
**Endpoint:** `https://hermes-node.tail007e79.ts.net:8443`
**Pinned YAML:** `https://raw.githubusercontent.com/cipoklean/plumb/f384f85d005ff264064747f26a040e6b272d3c62/miners/plumbline-chain.yaml`
**Source release:** v0.3.11 in this repository (26 Dec 2026 UTC) — versioned separately from any running deployment; running endpoint health: `https://hermes-node.tail007e79.ts.net:8443/health`

## Declared capabilities (5 intents)

- `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` — beacon-chain validator state directly from the Beacon API (0x02 consolidated validators, slashed/zero-balance detection)
- `GAS_PRICE_GENERAL` — multi-RPC quorum gas oracle across 38 EVM chains, exact wei precision, EIP-1559 context
- `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` — exact BigInt `totalSupply()` keyed by chain & contract, bare-address chain resolution
- `WALLET_BALANCE_CHECK_GENERAL` — native/ERC-20 balances with on-chain ENS resolution and pinned block evidence
- `TVL_LOOKUP_GENERAL` — DefiLlama protocol/chain TVL and DEX pool liquidity

## Validation status (devnode, Dec 17 19:16 UTC)

- **Approved:** `VALIDATOR_PERFORMANCE_VERIFY_GENERAL`, `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL`
- **Validation-rejected yet still routable:** `GAS_PRICE_GENERAL`, `WALLET_BALANCE_CHECK_GENERAL`, `TVL_LOOKUP_GENERAL`
- **EDGAR companion miner (`Reg #6392` / `plumbline-edgar`):** validation pending (queued)

Descriptors are unchanged; this pack makes no claim of new grades or of a live deployment of the v0.3.5 source release.

## On-chain registration (Ethereum Sepolia)

- Registration tx: `0x0062d5b4e5df9c8cdd984ee19d64b3838bd3a9739a7842678b055960e1561491` (block `12287526`)
- Intent expansion tx (`updateMiner`): `0xd16bf5254de3cad263da6306662d1e93d0bd772ed085a620d4ce75cb6021fd47` (block `12287598`)

## Evidence

- Redacted consumption log: `evidence/consumption-day1-redacted.md`
- Comparative scoreboard: `evidence/comparative-scoreboard.md`

## Verification instructions

```bash
# offline unit tests (no network, no live service dependency)
node --test test/*.test.mjs

# note: test/self-test.mjs and test/eval-sim.mjs are live integration harnesses,
# not unit tests — never run them with a bare node --test

# external black-box canary against any deployment (requires curl + jq)
PLUMB_URL=https://hermes-node.tail007e79.ts.net:8443 \
EDGAR_URL=https://hermes-node.tail007e79.ts.net/edgar \
bash scripts/external-canary.sh
```
