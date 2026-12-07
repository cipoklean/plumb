# Plumbline Comparative Benchmark Scoreboard

- **Run timestamp:** 2026-12-07T09:17:13.855Z
- **Mode:** `telegraph` (with live Telegraph market comparison)
- **Plumbline score:** **4/4** verified against independent ground truth
- **Total paid spend:** $0.1000 USDC

| Case | Ground truth | Plumbline | Verdict | Evidence / Receipt | Auto-routed market |
|---|---:|---:|---|---|---|
| Validator #206 effective balance (consolidated 0x02, issue #252) | 314000000000 gwei (publicnode beacon API) | 314000000000 gwei | PASS | `miner 6355 / $0.01 / ep137 / 0x04e8b561b000` | miner 6307 ($0.02, 282ms): 314000000000 (PASS) |
| Validator #1731581 effective balance (slashed zero-balance) | 0 gwei (publicnode beacon API) | 0 gwei | PASS | `miner 6355 / $0.01 / ep137 / 0xf22b0038de53` | miner 6307 ($0.02, 253ms): 0 (PASS) |
| Ethereum mainnet gas price (issue #243) | 0.326019 gwei (mevblocker eth_gasPrice) | 0.326019 gwei | PASS | `miner 6355 / $0.01 / ep137 / 0x06925a4a992a` | miner 6204 ($0.01, 6450ms): 0.320601342 (PASS) |
| Polygon USDT total supply (chain isolation, issue #253) | 753350464.766633 tokens (polygon.drpc.org totalSupply()) | 753350464.766633 tokens | PASS | `miner 6355 / $0.01 / ep137 / 0xa0f7f413c203` | miner 6301 ($0.01, 511ms): 753350464.766633 (PASS) |
