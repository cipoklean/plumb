
## Plumb correctness self-test — 2026-12-05T21:05:02.729Z

- validator 1 (control — known-active genesis validator): plumb eff 32 ETH / status active_ongoing / slashed false — second source DISAGREE
- validator 1731581: ERROR — all endpoints failed for /eth/v1/beacon/states/head/validators/1731581: HTTP 429 from https://lodestar-mainnet.chainsafe.io/eth/v1/beacon/states/head/validators/1731581
- validator 1000000: ERROR — all endpoints failed for /eth/v1/beacon/states/head/validators/1000000: HTTP 429 from https://lodestar-mainnet.chainsafe.io/eth/v1/beacon/states/head/validators/1000000
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: HTTP 525 from https://eth.llamarpc.com
- gas base (L2 — the chains differ, answers must too): plumb 0.0061 gwei vs independent read 0.0061 gwei — AGREE

**Result: 1/5 answers verified against independent ground truth.**


## Plumb correctness self-test — 2026-12-05T21:05:23.080Z

- validator 1: ERROR — beaconcha.in HTTP 401
- validator 1731581: ERROR — beaconcha.in HTTP 401
- validator 1000000: ERROR — beaconcha.in HTTP 401
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: HTTP 429 from https://eth.merkle.io
- gas base (L2 — the chains differ, answers must too): plumb 0.006 gwei vs independent read 0.0060 gwei — AGREE

**Result: 1/5 answers verified against independent ground truth.**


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

