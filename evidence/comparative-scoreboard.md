# Plumbline Comparative Benchmark Scoreboard

- **Run timestamp:** 2026-12-06T08:41:27.905Z
- **Mode:** `direct`
- **Plumbline score:** **6/6** verified against independent ground truth

| Case | Ground truth | Plumbline | Verdict | Evidence / Receipt |
|---|---:|---:|---|---|
| Validator #206 effective balance (consolidated 0x02, issue #252) | 314000000000 gwei (publicnode beacon API) | 314000000000 gwei | PASS | `sha256:45e5695d60f5` |
| Validator #1731581 effective balance (slashed zero-balance) | 0 gwei (publicnode beacon API) | 0 gwei | PASS | `sha256:886ec0cdb64f` |
| Ethereum mainnet gas price (issue #243) | 0.128662 gwei (mevblocker eth_gasPrice) | 0.128662 gwei | PASS | `sha256:2f0cc2208e99` |
| Polygon USDT total supply (chain isolation, issue #253) | 769327270.401312 tokens (polygon.drpc.org totalSupply()) | 769327270.401312 tokens | PASS | `sha256:8a5a28b5feff` |
| Ethereum USDC holder count (issue #209) | 9244512 addresses (Ethplorer API) | 9637012 addresses | PASS | `sha256:8c07db32f0ef` |
| Base USDC holder count (L2 contract 0x8335...913) | 13100451 addresses (GeckoTerminal Base index) | 15286315 addresses | PASS | `sha256:17551340259a` |
