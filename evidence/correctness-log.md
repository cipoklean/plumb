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


## Plumbline correctness self-test — 2026-12-06T12:15:01.136Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.134387 gwei ($0.003965 transfer) vs https://rpc.mevblocker.io 0.134387 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000177 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 274.921562 gwei ($0.000351 transfer) vs https://polygon.drpc.org 274.921562 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 770098939.910865 vs https://polygon.drpc.org 770098939.91 — AGREE
- supply USDC on base (Base USDC): plumbline 4184457209.101457 vs https://mainnet.base.org 4184457209.10 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9636568 vs ethplorer 9244090 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85727563 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-06T16:15:01.754Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.302055 gwei ($0.009225 transfer) vs https://rpc.mevblocker.io 0.302055 gwei — AGREE
- gas base (Base L2): plumbline 0.006507 gwei ($0.000199 transfer) vs https://mainnet.base.org 0.006505 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 282.926852 gwei ($0.000373 transfer) vs https://polygon.drpc.org 282.926852 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 753750044.179553 vs https://polygon.drpc.org 753750044.18 — AGREE
- supply USDC on base (Base USDC): plumbline 4187065349.142981 vs https://mainnet.base.org 4187065349.14 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9636347 vs ethplorer 9243899 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85771087 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-06T20:15:01.108Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.423456 gwei ($0.012912 transfer) vs https://rpc.mevblocker.io 0.423456 gwei — AGREE
- gas base (Base L2): plumbline 0.006001 gwei ($0.000183 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 273.277821 gwei ($0.000358 transfer) vs https://polygon.drpc.org 273.277821 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 752923799.28051 vs https://polygon.drpc.org 752923799.28 — AGREE
- supply USDC on base (Base USDC): plumbline 4181259186.817461 vs https://mainnet.base.org 4181259186.82 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9635932 vs ethplorer 9243617 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85795636 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-07T00:15:01.430Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.113718 gwei ($0.003422 transfer) vs https://rpc.mevblocker.io 0.113718 gwei — AGREE
- gas base (Base L2): plumbline 0.006001 gwei ($0.000181 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275.212326 gwei ($0.00036 transfer) vs https://polygon.drpc.org 271.896014 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 755575768.091058 vs https://polygon.drpc.org 755575768.09 — AGREE
- supply USDC on base (Base USDC): plumbline 4179253729.494707 vs https://mainnet.base.org 4179253729.49 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9635650 vs ethplorer 9243474 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85803764 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-07T04:15:01.357Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006544 gwei ($0.000202 transfer) vs https://mainnet.base.org 0.006544 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275.837218 gwei ($0.00036 transfer) vs https://polygon.drpc.org 275.837218 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 754861565.266712 vs https://polygon.drpc.org 754861565.27 — AGREE
- supply USDC on base (Base USDC): plumbline 4179148171.404161 vs https://mainnet.base.org 4179148171.40 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9632840 vs ethplorer 9240589 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85800509 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-07T08:15:01.468Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.114306 gwei ($0.003591 transfer) vs https://rpc.mevblocker.io 0.114306 gwei — AGREE
- gas base (Base L2): plumbline 0.008705 gwei ($0.000273 transfer) vs https://mainnet.base.org 0.008704 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 254.900242 gwei ($0.000334 transfer) vs https://polygon.drpc.org 254.900242 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 753835254.458744 vs https://polygon.drpc.org 753835254.46 — AGREE
- supply USDC on base (Base USDC): plumbline 4182550766.093949 vs https://mainnet.base.org 4182550766.09 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9630617 vs ethplorer 9238756 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85838567 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-07T12:15:01.788Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.181726 gwei ($0.005623 transfer) vs https://rpc.mevblocker.io 0.181726 gwei — AGREE
- gas base (Base L2): plumbline 0.011698 gwei ($0.000362 transfer) vs https://mainnet.base.org 0.011696 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 273.251334 gwei ($0.000351 transfer) vs https://polygon.drpc.org 272.485906 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 752253888.384474 vs https://polygon.drpc.org 752253888.38 — AGREE
- supply USDC on base (Base USDC): plumbline 4176130352.282648 vs https://mainnet.base.org 4176130352.28 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9628022 vs ethplorer 9235588 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85876916 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-07T16:15:01.968Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 2.201074 gwei ($0.067856 transfer) vs https://rpc.mevblocker.io 2.201074 gwei — AGREE
- gas base (Base L2): plumbline 0.006563 gwei ($0.000202 transfer) vs https://mainnet.base.org 0.006559 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 272.127907 gwei ($0.000348 transfer) vs https://polygon.drpc.org 272.127907 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281676136.94473 vs https://rpc.mevblocker.io 80281676136.94 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 748599786.333542 vs https://polygon.drpc.org 748599786.33 — AGREE
- supply USDC on base (Base USDC): plumbline 4186129604.087606 vs https://mainnet.base.org 4186129604.09 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9628753 vs ethplorer 9236504 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85932799 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-07T20:15:01.451Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.189955 gwei ($0.005806 transfer) vs https://rpc.mevblocker.io 0.189955 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000183 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000352 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 747209619.821572 vs https://polygon.drpc.org 747209619.82 — AGREE
- supply USDC on base (Base USDC): plumbline 4156791382.381681 vs https://mainnet.base.org 4156791382.38 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9626344 vs ethplorer 9234910 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85960385 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-08T00:15:01.535Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.190672 gwei ($0.005786 transfer) vs https://rpc.mevblocker.io 0.190672 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000182 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000351 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 748847017.835144 vs https://polygon.drpc.org 748847017.84 — AGREE
- supply USDC on base (Base USDC): plumbline 4132914725.815246 vs https://mainnet.base.org 4132914725.82 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9616936 vs ethplorer 9225726 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85972910 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-08T04:15:01.937Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.176126 gwei ($0.005324 transfer) vs https://rpc.mevblocker.io 0.176126 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000181 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000349 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 747877278.503708 vs https://polygon.drpc.org 747877278.50 — AGREE
- supply USDC on base (Base USDC): plumbline 4113969798.121694 vs https://mainnet.base.org 4113969798.12 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9601257 vs ethplorer 9210035 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 85978896 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-08T08:15:01.434Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.181323 gwei ($0.005488 transfer) vs https://rpc.mevblocker.io 0.181323 gwei — AGREE
- gas base (Base L2): plumbline 0.006006 gwei ($0.000182 transfer) vs https://mainnet.base.org 0.006003 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000351 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 746894842.378434 vs https://polygon.drpc.org 746894842.38 — AGREE
- supply USDC on base (Base USDC): plumbline 4090645050.632157 vs https://mainnet.base.org 4090645050.63 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9591003 vs ethplorer 9199235 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86001889 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-08T12:15:02.029Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.265877 gwei ($0.008126 transfer) vs https://rpc.mevblocker.io 0.265877 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000183 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000356 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 747814215.981395 vs https://polygon.drpc.org 747814215.98 — AGREE
- supply USDC on base (Base USDC): plumbline 4097551133.103534 vs https://mainnet.base.org 4097551133.10 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9590960 vs ethplorer 9199271 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86044003 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-08T16:15:01.979Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 1.577987 gwei ($0.046884 transfer) vs https://rpc.mevblocker.io 1.577987 gwei — AGREE
- gas base (Base L2): plumbline 0.006002 gwei ($0.000178 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000347 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 750067938.039613 vs https://polygon.drpc.org 750067938.04 — AGREE
- supply USDC on base (Base USDC): plumbline 4095843454.89017 vs https://mainnet.base.org 4095843454.89 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9588911 vs ethplorer 9197119 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86101499 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-08T20:15:01.660Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.186821 gwei ($0.005642 transfer) vs https://rpc.mevblocker.io 0.186821 gwei — AGREE
- gas base (Base L2): plumbline 0.006001 gwei ($0.000181 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000363 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 749379834.945944 vs https://polygon.drpc.org 749379834.95 — AGREE
- supply USDC on base (Base USDC): plumbline 4104451908.654943 vs https://mainnet.base.org 4104451908.65 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9590657 vs ethplorer 9198982 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86148615 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-09T00:15:01.319Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.119177 gwei ($0.003585 transfer) vs https://rpc.mevblocker.io 0.119177 gwei — AGREE
- gas base (Base L2): plumbline 0.006003 gwei ($0.000181 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000352 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 752412271.689814 vs https://polygon.drpc.org 752412271.69 — AGREE
- supply USDC on base (Base USDC): plumbline 4105298517.232023 vs https://mainnet.base.org 4105298517.23 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9591037 vs ethplorer 9199624 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86164436 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-09T04:15:01.805Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.065251 gwei ($0.001945 transfer) vs https://rpc.mevblocker.io 0.065251 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000179 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00035 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 751377446.745594 vs https://polygon.drpc.org 751377446.75 — AGREE
- supply USDC on base (Base USDC): plumbline 4087596021.468301 vs https://mainnet.base.org 4087596021.47 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9591033 vs ethplorer 9199770 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86163669 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-09T08:15:01.673Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.100318 gwei ($0.003015 transfer) vs https://rpc.mevblocker.io 0.100318 gwei — AGREE
- gas base (Base L2): plumbline 0.006002 gwei ($0.00018 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000349 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 750943335.449264 vs https://polygon.drpc.org 750943335.45 — AGREE
- supply USDC on base (Base USDC): plumbline 4083773697.811758 vs https://mainnet.base.org 4083773697.81 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9590803 vs ethplorer 9199557 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86190851 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-09T12:15:01.603Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.10182 gwei ($0.003088 transfer) vs https://rpc.mevblocker.io 0.101820 gwei — AGREE
- gas base (Base L2): plumbline 0.013494 gwei ($0.000409 transfer) vs https://mainnet.base.org 0.013488 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000348 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 748504367.237339 vs https://polygon.drpc.org 748504367.24 — AGREE
- supply USDC on base (Base USDC): plumbline 4011891851.605025 vs https://mainnet.base.org 4011891851.61 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9592085 vs ethplorer 9200955 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86241142 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-09T16:15:01.077Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 13.270052 gwei ($0.424228 transfer) vs https://rpc.mevblocker.io 13.270052 gwei — AGREE
- gas base (Base L2): plumbline 0.006004 gwei ($0.000192 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000361 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 752012420.621435 vs https://polygon.drpc.org 752012420.62 — AGREE
- supply USDC on base (Base USDC): plumbline 4077055348.943111 vs https://mainnet.base.org 4077055348.94 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9594078 vs ethplorer 9202930 (ratio 1.043) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86254015 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-09T20:15:01.208Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.501315 gwei ($0.015688 transfer) vs https://rpc.mevblocker.io 0.501315 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000188 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 278.75 gwei ($0.000359 transfer) vs https://polygon.drpc.org 278.750000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 751516790.180912 vs https://polygon.drpc.org 751516790.18 — AGREE
- supply USDC on base (Base USDC): plumbline 4091822070.708617 vs https://mainnet.base.org 4091822070.71 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9596039 vs ethplorer 9205044 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86301880 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-10T00:15:01.433Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.101019 gwei ($0.003194 transfer) vs https://rpc.mevblocker.io 0.101019 gwei — AGREE
- gas base (Base L2): plumbline 0.006013 gwei ($0.00019 transfer) vs https://mainnet.base.org 0.006010 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000367 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 752187243.388295 vs https://polygon.drpc.org 752187243.39 — AGREE
- supply USDC on base (Base USDC): plumbline 4086161647.660403 vs https://mainnet.base.org 4086161647.66 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9597217 vs ethplorer 9206453 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86300825 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-10T04:15:02.032Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.068793 gwei ($0.00214 transfer) vs https://rpc.mevblocker.io 0.068793 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000187 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000359 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 751854982.335312 vs https://polygon.drpc.org 751854982.34 — AGREE
- supply USDC on base (Base USDC): plumbline 4084390767.036039 vs https://mainnet.base.org 4084390767.04 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9596974 vs ethplorer 9206281 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86321847 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-10T08:15:01.619Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.098375 gwei ($0.003041 transfer) vs https://rpc.mevblocker.io 0.098375 gwei — AGREE
- gas base (Base L2): plumbline 0.006066 gwei ($0.000188 transfer) vs https://mainnet.base.org 0.006067 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000364 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 752733195.299707 vs https://polygon.drpc.org 752733195.30 — AGREE
- supply USDC on base (Base USDC): plumbline 4075960415.354845 vs https://mainnet.base.org 4075960415.35 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9596906 vs ethplorer 9206436 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86346603 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-10T12:15:01.438Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.075368 gwei ($0.002329 transfer) vs https://rpc.mevblocker.io 0.075368 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000185 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00036 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 754137991.467358 vs https://polygon.drpc.org 754137991.47 — AGREE
- supply USDC on base (Base USDC): plumbline 4075797454.973836 vs https://mainnet.base.org 4075797454.97 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9597418 vs ethplorer 9207051 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86371825 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-10T16:15:01.502Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 2.083067 gwei ($0.064011 transfer) vs https://rpc.mevblocker.io 2.083067 gwei — AGREE
- gas base (Base L2): plumbline 0.006003 gwei ($0.000184 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000358 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 754192856.283315 vs https://polygon.drpc.org 754192856.28 — AGREE
- supply USDC on base (Base USDC): plumbline 4086132204.067919 vs https://mainnet.base.org 4086132204.07 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9599932 vs ethplorer 9209652 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86394652 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-10T20:15:01.128Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.091707 gwei ($0.002834 transfer) vs https://rpc.mevblocker.io 0.091707 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000185 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000364 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 754803547.50364 vs https://polygon.drpc.org 754803547.50 — AGREE
- supply USDC on base (Base USDC): plumbline 4106574118.847982 vs https://mainnet.base.org 4106574118.85 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9602329 vs ethplorer 9212245 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86417677 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-11T00:15:01.094Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.0636 gwei ($0.001936 transfer) vs https://rpc.mevblocker.io 0.063600 gwei — AGREE
- gas base (Base L2): plumbline 0.006008 gwei ($0.000183 transfer) vs https://mainnet.base.org 0.006003 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 277.5 gwei ($0.000356 transfer) vs https://polygon.drpc.org 277.500000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 753313873.961084 vs https://polygon.drpc.org 753313873.96 — AGREE
- supply USDC on base (Base USDC): plumbline 4085332940.784172 vs https://mainnet.base.org 4085332940.78 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9603802 vs ethplorer 9213717 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86412191 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-11T04:15:01.749Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.060351 gwei ($0.001848 transfer) vs https://rpc.mevblocker.io 0.060351 gwei — AGREE
- gas base (Base L2): plumbline 0.006003 gwei ($0.000184 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 276 gwei ($0.000356 transfer) vs https://polygon.drpc.org 276.000000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 749867363.318211 vs https://polygon.drpc.org 749867363.32 — AGREE
- supply USDC on base (Base USDC): plumbline 4084156622.788017 vs https://mainnet.base.org 4084156622.79 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9603239 vs ethplorer 9213152 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86428243 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-11T08:15:01.108Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.052228 gwei ($0.001574 transfer) vs https://rpc.mevblocker.io 0.052228 gwei — AGREE
- gas base (Base L2): plumbline 0.006001 gwei ($0.000181 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000351 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 749192551.193312 vs https://polygon.drpc.org 749192551.19 — AGREE
- supply USDC on base (Base USDC): plumbline 4063284519.196118 vs https://mainnet.base.org 4063284519.20 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9602508 vs ethplorer 9212575 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86470945 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-11T12:15:02.048Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.068347 gwei ($0.002089 transfer) vs https://rpc.mevblocker.io 0.068347 gwei — AGREE
- gas base (Base L2): plumbline 0.006045 gwei ($0.000185 transfer) vs https://mainnet.base.org 0.006039 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00036 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 748273047.877919 vs https://polygon.drpc.org 748273047.88 — AGREE
- supply USDC on base (Base USDC): plumbline 4053442048.170643 vs https://mainnet.base.org 4053442048.17 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9603307 vs ethplorer 9213600 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86517054 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-11T16:15:01.843Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 1.93247 gwei ($0.058362 transfer) vs https://rpc.mevblocker.io 1.932470 gwei — AGREE
- gas base (Base L2): plumbline 0.006016 gwei ($0.000182 transfer) vs https://mainnet.base.org 0.006013 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000358 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 749391874.44229 vs https://polygon.drpc.org 749391874.44 — AGREE
- supply USDC on base (Base USDC): plumbline 4211980606.149281 vs https://mainnet.base.org 4211980606.15 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9607883 vs ethplorer 9217974 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86553844 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-11T20:15:01.670Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.071157 gwei ($0.002146 transfer) vs https://rpc.mevblocker.io 0.071157 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000181 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275.5 gwei ($0.000359 transfer) vs https://polygon.drpc.org 275.500000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 749445354.548297 vs https://polygon.drpc.org 749445354.55 — AGREE
- supply USDC on base (Base USDC): plumbline 4205510669.816059 vs https://mainnet.base.org 4205510669.82 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9609892 vs ethplorer 9220017 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86584027 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-12T00:15:01.471Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006 gwei ($0.000183 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000367 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 749236942.150183 vs https://polygon.drpc.org 749236942.15 — AGREE
- supply USDC on base (Base USDC): plumbline 4120697448.541699 vs https://mainnet.base.org 4120697448.54 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9220714 vs ethplorer 9220737 (ratio 1.000) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86595102 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-12T04:15:01.214Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.052457 gwei ($0.001607 transfer) vs https://rpc.mevblocker.io 0.052457 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000184 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000367 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 751048903.050095 vs https://polygon.drpc.org 751048903.05 — AGREE
- supply USDC on base (Base USDC): plumbline 4117846662.17483 vs https://mainnet.base.org 4117846662.17 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9610247 vs ethplorer 9220893 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86612015 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-12T08:15:01.122Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.068411 gwei ($0.002094 transfer) vs https://rpc.mevblocker.io 0.068411 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000184 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 283 gwei ($0.000368 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 750755696.67898 vs https://polygon.drpc.org 750755696.68 — AGREE
- supply USDC on base (Base USDC): plumbline 4118042399.216468 vs https://mainnet.base.org 4118042399.22 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9610849 vs ethplorer 9221505 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86653672 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-12T12:15:01.937Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.060442 gwei ($0.001858 transfer) vs https://rpc.mevblocker.io 0.060442 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000184 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 278.36 gwei ($0.000361 transfer) vs https://polygon.drpc.org 278.360000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 721173398.773752 vs https://polygon.drpc.org 721173398.77 — AGREE
- supply USDC on base (Base USDC): plumbline 4119185688.56323 vs https://mainnet.base.org 4119185889.21 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9611301 vs ethplorer 9222027 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86692918 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-12T16:15:01.088Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.066735 gwei ($0.002065 transfer) vs https://rpc.mevblocker.io 0.066735 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000186 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000361 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 721523855.575757 vs https://polygon.drpc.org 721523855.58 — AGREE
- supply USDC on base (Base USDC): plumbline 4122163899.480539 vs https://mainnet.base.org 4122163908.30 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9612005 vs ethplorer 9223670 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86724543 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-12T20:15:01.726Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.060843 gwei ($0.00187 transfer) vs https://rpc.mevblocker.io 0.060843 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000184 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 276.5 gwei ($0.000362 transfer) vs https://polygon.drpc.org 276.500000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 720729569.45993 vs https://polygon.drpc.org 720729569.46 — AGREE
- supply USDC on base (Base USDC): plumbline 4120722164.958724 vs https://mainnet.base.org 4120722164.96 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9615065 vs ethplorer 9225081 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86751391 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-13T00:15:01.726Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.053505 gwei ($0.001639 transfer) vs https://rpc.mevblocker.io 0.053505 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000184 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 277 gwei ($0.000361 transfer) vs https://polygon.drpc.org 277.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 719462466.435719 vs https://polygon.drpc.org 719462466.44 — AGREE
- supply USDC on base (Base USDC): plumbline 4116875314.638139 vs https://mainnet.base.org 4116875314.64 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9615248 vs ethplorer 9225389 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86762638 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-13T04:15:01.170Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.052426 gwei ($0.001619 transfer) vs https://rpc.mevblocker.io 0.052426 gwei — AGREE
- gas base (Base L2): plumbline 0.00609 gwei ($0.000188 transfer) vs https://mainnet.base.org 0.006090 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000367 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 719558744.592294 vs https://polygon.drpc.org 719558744.59 — AGREE
- supply USDC on base (Base USDC): plumbline 4113000272.802532 vs https://mainnet.base.org 4113000272.80 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9614450 vs ethplorer 9224480 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86793606 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-13T08:15:01.582Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.049803 gwei ($0.001559 transfer) vs https://rpc.mevblocker.io 0.049803 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000188 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00037 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 718970624.405588 vs https://polygon.drpc.org 718970624.41 — AGREE
- supply USDC on base (Base USDC): plumbline 4118962212.173911 vs https://mainnet.base.org 4118962212.17 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9615437 vs ethplorer 9225132 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86831824 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-13T12:15:01.254Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.652976 gwei ($0.02017 transfer) vs https://rpc.mevblocker.io 0.652976 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000185 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000367 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 719376299.026525 vs https://polygon.drpc.org 719376299.03 — AGREE
- supply USDC on base (Base USDC): plumbline 4114428411.956303 vs https://mainnet.base.org 4114428411.96 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9616024 vs ethplorer 9225689 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86876833 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-13T16:15:01.460Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 1.003814 gwei ($0.031138 transfer) vs https://rpc.mevblocker.io 1.003814 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000186 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000363 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 721490649.64943 vs https://polygon.drpc.org 721490649.65 — AGREE
- supply USDC on base (Base USDC): plumbline 4111325559.667316 vs https://mainnet.base.org 4111325559.67 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9617106 vs ethplorer 9227042 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86923131 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-13T20:15:01.119Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.070611 gwei ($0.002185 transfer) vs https://rpc.mevblocker.io 0.070611 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000186 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000363 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 719715634.28069 vs https://polygon.drpc.org 719715634.28 — AGREE
- supply USDC on base (Base USDC): plumbline 4106917971.551975 vs https://mainnet.base.org 4106917971.55 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9618511 vs ethplorer 9228383 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86950125 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-14T00:15:01.612Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.074191 gwei ($0.002295 transfer) vs https://rpc.mevblocker.io 0.074191 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000186 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000361 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 719173905.893161 vs https://polygon.drpc.org 719173905.89 — AGREE
- supply USDC on base (Base USDC): plumbline 4108312889.31748 vs https://mainnet.base.org 4108312889.32 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9619197 vs ethplorer 9228556 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86960127 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-14T04:15:01.869Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.045453 gwei ($0.001404 transfer) vs https://rpc.mevblocker.io 0.045453 gwei — AGREE
- gas base (Base L2): plumbline 0.006002 gwei ($0.000185 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000358 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 717303920.233985 vs https://polygon.drpc.org 717303920.23 — AGREE
- supply USDC on base (Base USDC): plumbline 4102776519.222296 vs https://mainnet.base.org 4102776519.22 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9617818 vs ethplorer 9227252 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 86995594 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-14T08:22:16.656Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.049226 gwei ($0.001532 transfer) vs https://rpc.mevblocker.io 0.049226 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000187 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000356 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 718318103.024205 vs https://polygon.drpc.org 718318103.02 — AGREE
- supply USDC on base (Base USDC): plumbline 4081611762.927429 vs https://mainnet.base.org 4081611762.93 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9617652 vs ethplorer 9227546 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87042700 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-14T16:15:02.100Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.337512 gwei ($0.010354 transfer) vs https://rpc.mevblocker.io 0.337512 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000184 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000354 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 717983875.627014 vs https://polygon.drpc.org 717983875.63 — AGREE
- supply USDC on base (Base USDC): plumbline 4080180056.029704 vs https://mainnet.base.org 4080180056.03 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9625368 vs ethplorer 9235283 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87170221 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-14T20:15:01.936Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.229505 gwei ($0.006928 transfer) vs https://rpc.mevblocker.io 0.229505 gwei — AGREE
- gas base (Base L2): plumbline 0.006013 gwei ($0.000182 transfer) vs https://mainnet.base.org 0.006011 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 276 gwei ($0.000345 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 715908739.391644 vs https://polygon.drpc.org 715908739.39 — AGREE
- supply USDC on base (Base USDC): plumbline 4076084614.722433 vs https://mainnet.base.org 4076084654.62 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9624663 vs ethplorer 9232336 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87218620 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-15T00:15:01.558Z

- validator 1: ERROR — second-source lodestar beacon unavailable after retries
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.195359 gwei ($0.005678 transfer) vs https://rpc.mevblocker.io 0.195359 gwei — AGREE
- gas base (Base L2): plumbline 0.006001 gwei ($0.000174 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000337 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 717423266.070693 vs https://polygon.drpc.org 717423266.07 — AGREE
- supply USDC on base (Base USDC): plumbline 4074594936.200526 vs https://mainnet.base.org 4074594936.20 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9623881 vs ethplorer 9234203 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87240921 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-15T04:15:01.610Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.13796 gwei ($0.00398 transfer) vs https://rpc.mevblocker.io 0.137960 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000173 transfer) vs https://mainnet.base.org 0.006006 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000334 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 715678084.860734 vs https://polygon.drpc.org 715678084.86 — AGREE
- supply USDC on base (Base USDC): plumbline 4062290520.773764 vs https://mainnet.base.org 4062290520.77 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9624560 vs ethplorer 9235131 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87269411 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-15T08:15:01.938Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.075599 gwei ($0.002166 transfer) vs https://rpc.mevblocker.io 0.075599 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000172 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000332 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 718150557.896236 vs https://polygon.drpc.org 718150557.90 — AGREE
- supply USDC on base (Base USDC): plumbline 4061118627.950626 vs https://mainnet.base.org 4061118627.95 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9625441 vs ethplorer 9235897 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87314870 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-15T12:15:01.429Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.186799 gwei ($0.00545 transfer) vs https://rpc.mevblocker.io 0.186799 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000175 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000334 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 717059086.48733 vs https://polygon.drpc.org 717059086.49 — AGREE
- supply USDC on base (Base USDC): plumbline 4068950305.939023 vs https://mainnet.base.org 4068950305.94 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9626965 vs ethplorer 9240009 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87367723 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-15T16:15:01.657Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 1.372936 gwei ($0.039797 transfer) vs https://rpc.mevblocker.io 1.372936 gwei — AGREE
- gas base (Base L2): plumbline 0.006119 gwei ($0.000177 transfer) vs https://mainnet.base.org 0.006118 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000332 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 719982482.69663 vs https://polygon.drpc.org 719982482.70 — AGREE
- supply USDC on base (Base USDC): plumbline 4058582669.129423 vs https://mainnet.base.org 4058582669.13 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9630657 vs ethplorer 9242852 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87421038 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-15T20:15:01.156Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.158425 gwei ($0.004674 transfer) vs https://rpc.mevblocker.io 0.158425 gwei — AGREE
- gas base (Base L2): plumbline 0.006009 gwei ($0.000177 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000333 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 719252613.102573 vs https://polygon.drpc.org 719252613.10 — AGREE
- supply USDC on base (Base USDC): plumbline 4073879944.04867 vs https://mainnet.base.org 4073879944.05 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9634489 vs ethplorer 9244271 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87435904 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-16T00:15:01.244Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.147704 gwei ($0.00427 transfer) vs https://rpc.mevblocker.io 0.147704 gwei — AGREE
- gas base (Base L2): plumbline 0.006024 gwei ($0.000174 transfer) vs https://mainnet.base.org 0.006024 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000327 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 720544748.357726 vs https://polygon.drpc.org 720544748.36 — AGREE
- supply USDC on base (Base USDC): plumbline 4084306124.822662 vs https://mainnet.base.org 4084306124.82 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9637738 vs ethplorer 9247632 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87447826 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-16T04:15:01.062Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.063903 gwei ($0.001885 transfer) vs https://rpc.mevblocker.io 0.063903 gwei — AGREE
- gas base (Base L2): plumbline 0.006003 gwei ($0.000177 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000333 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 722529873.896186 vs https://polygon.drpc.org 722529873.90 — AGREE
- supply USDC on base (Base USDC): plumbline 4092343970.509355 vs https://mainnet.base.org 4092343970.51 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9639144 vs ethplorer 9248596 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87474518 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-16T08:15:01.541Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.078402 gwei ($0.002283 transfer) vs https://rpc.mevblocker.io 0.078402 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000175 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000334 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 722418456.188915 vs https://polygon.drpc.org 722418456.19 — AGREE
- supply USDC on base (Base USDC): plumbline 4126798287.40142 vs https://mainnet.base.org 4126798287.40 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9639549 vs ethplorer 9249761 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87502622 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-16T12:15:01.825Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.080499 gwei ($0.002319 transfer) vs https://rpc.mevblocker.io 0.080499 gwei — AGREE
- gas base (Base L2): plumbline 0.007019 gwei ($0.000202 transfer) vs https://mainnet.base.org 0.007018 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000331 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 721489086.756412 vs https://polygon.drpc.org 721489086.76 — AGREE
- supply USDC on base (Base USDC): plumbline 4125763063.075348 vs https://mainnet.base.org 4125763063.08 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9640763 vs ethplorer 9250785 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87549852 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-16T16:15:01.315Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 1.332272 gwei ($0.036764 transfer) vs https://rpc.mevblocker.io 1.332272 gwei — AGREE
- gas base (Base L2): plumbline 0.006026 gwei ($0.000166 transfer) vs https://mainnet.base.org 0.006026 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000336 transfer) vs https://polygon.drpc.org 276.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 720652545.786121 vs https://polygon.drpc.org 720652545.79 — AGREE
- supply USDC on base (Base USDC): plumbline 4127360073.884921 vs https://mainnet.base.org 4127360073.88 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9643735 vs ethplorer 9253775 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87605362 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-16T20:15:01.177Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.181688 gwei ($0.005157 transfer) vs https://rpc.mevblocker.io 0.181688 gwei — AGREE
- gas base (Base L2): plumbline 0.006002 gwei ($0.00017 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000337 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 718552036.995596 vs https://polygon.drpc.org 718552037.00 — AGREE
- supply USDC on base (Base USDC): plumbline 4129302567.824962 vs https://mainnet.base.org 4129302567.82 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9646101 vs ethplorer 9255182 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87634605 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-17T00:15:01.681Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.08811 gwei ($0.002512 transfer) vs https://rpc.mevblocker.io 0.088110 gwei — AGREE
- gas base (Base L2): plumbline 0.006003 gwei ($0.000171 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000338 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281603379.93002 vs https://rpc.mevblocker.io 80281603379.93 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 717215875.362014 vs https://polygon.drpc.org 717215875.36 — AGREE
- supply USDC on base (Base USDC): plumbline 4126501676.60162 vs https://mainnet.base.org 4126501676.60 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9646589 vs ethplorer 9256363 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87647675 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-17T04:15:01.089Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.08306 gwei ($0.002429 transfer) vs https://rpc.mevblocker.io 0.083060 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000175 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000336 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 716300716.045936 vs https://polygon.drpc.org 716300716.05 — AGREE
- supply USDC on base (Base USDC): plumbline 4128595212.559022 vs https://mainnet.base.org 4128595212.56 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9646893 vs ethplorer 9256645 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87676626 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-17T08:15:01.547Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.059871 gwei ($0.00177 transfer) vs https://rpc.mevblocker.io 0.059871 gwei — AGREE
- gas base (Base L2): plumbline 0.006073 gwei ($0.00018 transfer) vs https://mainnet.base.org 0.026103 gwei — DISAGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00034 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 715648415.219953 vs https://polygon.drpc.org 715648415.22 — AGREE
- supply USDC on base (Base USDC): plumbline 4129678728.242229 vs https://mainnet.base.org 4129678728.24 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9647269 vs ethplorer 9257236 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87711448 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-17T12:15:01.387Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.109302 gwei ($0.003295 transfer) vs https://rpc.mevblocker.io 0.109302 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.000181 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00035 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 715261114.39097 vs https://polygon.drpc.org 715261114.39 — AGREE
- supply USDC on base (Base USDC): plumbline 4130176966.101088 vs https://mainnet.base.org 4130176966.10 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9649168 vs ethplorer 9259022 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87750445 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-17T16:15:01.440Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.347911 gwei ($0.010724 transfer) vs https://rpc.mevblocker.io 0.347911 gwei — AGREE
- gas base (Base L2): plumbline 0.006001 gwei ($0.000185 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000344 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 714964823.014926 vs https://polygon.drpc.org 714964823.01 — AGREE
- supply USDC on base (Base USDC): plumbline 4151807341.121367 vs https://mainnet.base.org 4151807341.12 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9652103 vs ethplorer 9261208 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87799457 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-17T20:15:01.665Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.19094924 gwei ($0.0059814582101064 transfer) vs https://rpc.mevblocker.io 0.190949 gwei — AGREE
- gas base (Base L2): plumbline 0.006012451 gwei ($0.00018833918583186003 transfer) vs https://mainnet.base.org 0.006014 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.000357798 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 712397795.256348 vs https://polygon.drpc.org 712397795.26 — AGREE
- supply USDC on base (Base USDC): plumbline 4163854836.134157 vs https://mainnet.base.org 4163854836.13 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9653663 vs ethplorer 9263651 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87832321 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-18T00:15:01.148Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.112809074 gwei ($0.0034387556184697797 transfer) vs https://rpc.mevblocker.io 0.112809 gwei — AGREE
- gas base (Base L2): plumbline 0.00600057 gwei ($0.00018291519529289998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 277.500000002 gwei ($0.00034947517500251874 transfer) vs https://polygon.drpc.org 277.500000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 710101515.002699 vs https://polygon.drpc.org 710101515.00 — AGREE
- supply USDC on base (Base USDC): plumbline 4131130206.280556 vs https://mainnet.base.org 4131130206.28 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9654471 vs ethplorer 9264922 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87847611 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-18T04:15:01.134Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.051020985 gwei ($0.0015307780210663498 transfer) vs https://rpc.mevblocker.io 0.051021 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00018001745999999999 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00034286174999999995 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 710798692.905317 vs https://polygon.drpc.org 710798692.91 — AGREE
- supply USDC on base (Base USDC): plumbline 4134581893.674598 vs https://mainnet.base.org 4134581893.67 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9654836 vs ethplorer 9264439 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87867958 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-18T08:15:01.991Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.085791399 gwei ($0.00257456814117237 transfer) vs https://rpc.mevblocker.io 0.085791 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00018005778 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00034274625 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 708494500.922059 vs https://polygon.drpc.org 708494500.92 — AGREE
- supply USDC on base (Base USDC): plumbline 4135037002.854917 vs https://mainnet.base.org 4135037002.85 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9654901 vs ethplorer 9265816 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87899563 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-18T12:15:01.323Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.095354658 gwei ($0.0028840054453963203 transfer) vs https://rpc.mevblocker.io 0.095355 gwei — AGREE
- gas base (Base L2): plumbline 0.006000337 gwei ($0.00018148043257848 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00033200475 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 707813560.211846 vs https://polygon.drpc.org 707813560.21 — AGREE
- supply USDC on base (Base USDC): plumbline 4143564060.964133 vs https://mainnet.base.org 4143564060.96 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9656257 vs ethplorer 9267162 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87945296 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-18T16:15:01.802Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.380357363 gwei ($0.01187222749639605 transfer) vs https://rpc.mevblocker.io 0.380357 gwei — AGREE
- gas base (Base L2): plumbline 0.006009562 gwei ($0.0001875785620527 transfer) vs https://mainnet.base.org 0.006011 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00034043625 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281260943.54855 vs https://rpc.mevblocker.io 80281260943.55 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 705308904.463461 vs https://polygon.drpc.org 705308904.46 — AGREE
- supply USDC on base (Base USDC): plumbline 4146600861.348224 vs https://mainnet.base.org 4146600861.35 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9658523 vs ethplorer 9270319 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 87988186 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-18T20:15:01.534Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.165410265 gwei ($0.0052011140577858 transfer) vs https://rpc.mevblocker.io 0.165410 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00018866231999999997 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 279.875 gwei ($0.00034882220625 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 704825098.390028 vs https://polygon.drpc.org 704825098.39 — AGREE
- supply USDC on base (Base USDC): plumbline 4143862460.985357 vs https://mainnet.base.org 4143862460.99 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9661318 vs ethplorer 9272700 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88025347 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-19T00:15:01.433Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.079884806 gwei ($0.0025543853727831604 transfer) vs https://rpc.mevblocker.io 0.079885 gwei — AGREE
- gas base (Base L2): plumbline 0.006004025 gwei ($0.0001919838628365 transfer) vs https://mainnet.base.org 0.006006 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 279.375 gwei ($0.000352247175 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 702429422.071334 vs https://polygon.drpc.org 702429422.07 — AGREE
- supply USDC on base (Base USDC): plumbline 4143141451.253673 vs https://mainnet.base.org 4143141451.25 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9663340 vs ethplorer 9274106 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88038615 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-19T04:15:01.776Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006 gwei ($0.00019632816 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00035111999999999996 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 701777168.588148 vs https://polygon.drpc.org 701777168.59 — AGREE
- supply USDC on base (Base USDC): plumbline 4152721148.688793 vs https://mainnet.base.org 4152721148.69 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9664919 vs ethplorer 9274530 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88058087 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-19T08:15:01.360Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006 gwei ($0.00019938743999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00035256375 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 701153598.917621 vs https://polygon.drpc.org 701153598.92 — AGREE
- supply USDC on base (Base USDC): plumbline 4150520338.248788 vs https://mainnet.base.org 4150520338.25 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9664948 vs ethplorer 9274928 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88092829 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-19T12:15:01.121Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.047312685 gwei ($0.00155265612550335 transfer) vs https://rpc.mevblocker.io 0.047313 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019690145999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00034782825 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 700149833.536544 vs https://polygon.drpc.org 700149833.54 — AGREE
- supply USDC on base (Base USDC): plumbline 4147448095.33478 vs https://mainnet.base.org 4147448095.33 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9276096 vs ethplorer 9276121 (ratio 1.000) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88132072 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-19T16:15:01.092Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.258323 gwei ($0.00846884573262 transfer) vs https://rpc.mevblocker.io 0.258323 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019670364 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon: ERROR — all quorum endpoints failed for eth_gasPrice: all endpoints failed for eth_gasPrice: This operation was aborted; all endpoints failed for eth_gasPrice: This operation was aborted
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 698580634.106346 vs https://polygon.drpc.org 698580634.11 — AGREE
- supply USDC on base (Base USDC): plumbline 4155268092.608297 vs https://mainnet.base.org 4155268092.61 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9278734 vs ethplorer 9279012 (ratio 1.000) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88178248 vs source GeckoTerminal — AGREE

**Result: 10/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-19T20:15:01.127Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.077403231 gwei ($0.0025074467069526 transfer) vs https://rpc.mevblocker.io 0.077403 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019436759999999997 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00035262360000000003 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 699202139.450204 vs https://polygon.drpc.org 699202139.45 — AGREE
- supply USDC on base (Base USDC): plumbline 4150728367.520853 vs https://mainnet.base.org 4150728367.52 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9280952 vs ethplorer 9281038 (ratio 1.000) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88205602 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-20T00:15:01.067Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.046928764 gwei ($0.0015362923991511601 transfer) vs https://rpc.mevblocker.io 0.046929 gwei — AGREE
- gas base (Base L2): plumbline 0.007225591 gwei ($0.00023654193263379004 transfer) vs https://mainnet.base.org 0.007235 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00035268239999999997 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 699303715.772827 vs https://polygon.drpc.org 699313503.57 — AGREE
- supply USDC on base (Base USDC): plumbline 4159718338.990302 vs https://mainnet.base.org 4159718338.99 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9671632 vs ethplorer 9283123 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88216357 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-20T04:15:01.302Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.060997064 gwei ($0.0019789856945628 transfer) vs https://rpc.mevblocker.io 0.060997 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.0001946637 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00034985999999999996 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 698161143.045996 vs https://polygon.drpc.org 698161143.05 — AGREE
- supply USDC on base (Base USDC): plumbline 4160129101.045198 vs https://mainnet.base.org 4160129101.05 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9673779 vs ethplorer 9283759 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88220248 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-20T08:15:01.410Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.060299921 gwei ($0.0019650417655638 transfer) vs https://rpc.mevblocker.io 0.060300 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019552679999999999 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00034933079999999997 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 697090816.812092 vs https://polygon.drpc.org 697090816.81 — AGREE
- supply USDC on base (Base USDC): plumbline 4161752969.16254 vs https://mainnet.base.org 4161752969.16 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9674667 vs ethplorer 9284632 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88245463 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-20T12:15:02.004Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.067434517 gwei ($0.00219526259207283 transfer) vs https://rpc.mevblocker.io 0.067435 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019532394 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.0003472728 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 697877586.212692 vs https://polygon.drpc.org 697877586.21 — AGREE
- supply USDC on base (Base USDC): plumbline 4161898099.305761 vs https://mainnet.base.org 4161898099.31 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9675601 vs ethplorer 9285560 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88289319 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-20T16:15:01.126Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.095898782 gwei ($0.0030935930546110804 transfer) vs https://rpc.mevblocker.io 0.095899 gwei — AGREE
- gas base (Base L2): plumbline 0.006001085 gwei ($0.00019358864094990002 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 278.5 gwei ($0.00034517847000000004 transfer) vs https://polygon.drpc.org 278.500000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 696527249.861577 vs https://polygon.drpc.org 696527249.86 — AGREE
- supply USDC on base (Base USDC): plumbline 4155596780.554289 vs https://mainnet.base.org 4155596780.55 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9677525 vs ethplorer 9287470 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88326161 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-20T20:15:01.180Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006 gwei ($0.00019578383999999997 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.0003498012 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 696325360.250298 vs https://polygon.drpc.org 696325360.25 — AGREE
- supply USDC on base (Base USDC): plumbline 4154566944.606934 vs https://mainnet.base.org 4154566944.61 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9676459 vs ethplorer 9286366 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88358662 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-21T00:15:02.052Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.040998408 gwei ($0.0013199134067380799 transfer) vs https://rpc.mevblocker.io 0.040998 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019316555999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280.175 gwei ($0.0003432535995 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 695657707.485561 vs https://polygon.drpc.org 695657707.49 — AGREE
- supply USDC on base (Base USDC): plumbline 4147003104.087932 vs https://mainnet.base.org 4147003104.09 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9677804 vs ethplorer 9287773 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88369552 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-21T04:15:01.397Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.05597059 gwei ($0.0017669758545348 transfer) vs https://rpc.mevblocker.io 0.055971 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00018941831999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00033581625 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 695657603.049512 vs https://polygon.drpc.org 695657603.05 — AGREE
- supply USDC on base (Base USDC): plumbline 4141151091.763664 vs https://mainnet.base.org 4141151091.76 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9678100 vs ethplorer 9288073 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88397044 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-21T08:15:01.144Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.091853552 gwei ($0.0029136213069700804 transfer) vs https://rpc.mevblocker.io 0.091854 gwei — AGREE
- gas base (Base L2): plumbline 0.006000346 gwei ($0.00019033271522034002 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.0003357585 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 694087479.953797 vs https://polygon.drpc.org 694087479.95 — AGREE
- supply USDC on base (Base USDC): plumbline 4147798199.157864 vs https://mainnet.base.org 4147798199.16 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9679418 vs ethplorer 9289449 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88441382 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-21T12:15:01.248Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.205576928 gwei ($0.00643211353672608 transfer) vs https://rpc.mevblocker.io 0.205577 gwei — AGREE
- gas base (Base L2): plumbline 0.006002214 gwei ($0.00018779793187554002 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.0003322935 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 693935507.218379 vs https://polygon.drpc.org 693935507.22 — AGREE
- supply USDC on base (Base USDC): plumbline 4153280489.979515 vs https://mainnet.base.org 4153280489.98 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9681876 vs ethplorer 9291691 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88492395 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-21T16:15:02.010Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006001708 gwei ($0.00018626336788248 transfer) vs https://mainnet.base.org 0.006003 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00032495924999999997 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281209491.78755 vs https://rpc.mevblocker.io 80281209491.79 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677657115.702975 vs https://polygon.drpc.org 677657115.70 — AGREE
- supply USDC on base (Base USDC): plumbline 4177328354.009045 vs https://mainnet.base.org 4177328354.01 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9684135 vs ethplorer 9293861 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88535548 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-21T20:15:01.839Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.195241023 gwei ($0.00605242875997494 transfer) vs https://rpc.mevblocker.io 0.195241 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00018599867999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.0003225915 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677540104.454713 vs https://polygon.drpc.org 677540104.45 — AGREE
- supply USDC on base (Base USDC): plumbline 4189022889.633155 vs https://mainnet.base.org 4189022889.63 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9686558 vs ethplorer 9296456 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88571737 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-22T00:15:01.232Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.061654781 gwei ($0.0019185611442018 transfer) vs https://rpc.mevblocker.io 0.061655 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00018670679999999997 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.000320397 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281090957.95421 vs https://rpc.mevblocker.io 80281090957.95 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 676720640.131834 vs https://polygon.drpc.org 676720640.13 — AGREE
- supply USDC on base (Base USDC): plumbline 4185823831.532998 vs https://mainnet.base.org 4185823831.53 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9687753 vs ethplorer 9297632 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88585005 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-22T04:15:01.843Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.080581884 gwei ($0.00254811037507992 transfer) vs https://rpc.mevblocker.io 0.080582 gwei — AGREE
- gas base (Base L2): plumbline 0.00600012 gwei ($0.0001897320745656 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00032403525 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281090957.95421 vs https://rpc.mevblocker.io 80281090957.95 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 675770810.033821 vs https://polygon.drpc.org 675770810.03 — AGREE
- supply USDC on base (Base USDC): plumbline 4182782844.052234 vs https://mainnet.base.org 4182782844.05 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9688196 vs ethplorer 9298049 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88604482 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-22T08:15:01.691Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.069447257 gwei ($0.00211272931376199 transfer) vs https://rpc.mevblocker.io 0.069447 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00018253241999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00031698975 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281090957.95421 vs https://rpc.mevblocker.io 80281090957.95 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 676267089.573002 vs https://polygon.drpc.org 676267089.57 — AGREE
- supply USDC on base (Base USDC): plumbline 4179203905.126763 vs https://mainnet.base.org 4179203905.13 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9687864 vs ethplorer 9297666 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88638364 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-22T12:15:01.810Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.219419887 gwei ($0.00677754679120176 transfer) vs https://rpc.mevblocker.io 0.219420 gwei — AGREE
- gas base (Base L2): plumbline 0.006001309 gwei ($0.00018537131302032002 transfer) vs https://mainnet.base.org 0.006003 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 279.375 gwei ($0.00031821929999999995 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281090957.95421 vs https://rpc.mevblocker.io 80281090957.95 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 674516354.541635 vs https://polygon.drpc.org 674516354.54 — AGREE
- supply USDC on base (Base USDC): plumbline 4178163073.711459 vs https://mainnet.base.org 4178163073.71 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9689700 vs ethplorer 9299689 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88691294 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-22T16:15:01.392Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.487868252 gwei ($0.015003017180471883 transfer) vs https://rpc.mevblocker.io 0.487868 gwei — AGREE
- gas base (Base L2): plumbline 0.006001866 gwei ($0.00018457052358654 transfer) vs https://mainnet.base.org 0.006002 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00031127250000000003 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80281090957.95421 vs https://rpc.mevblocker.io 80281090957.95 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 673679337.538945 vs https://polygon.drpc.org 673679337.54 — AGREE
- supply USDC on base (Base USDC): plumbline 4185175970.017877 vs https://mainnet.base.org 4185175970.02 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9692614 vs ethplorer 9302447 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88737099 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-22T20:15:01.598Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.088017271 gwei ($0.00273241608247839 transfer) vs https://rpc.mevblocker.io 0.088017 gwei — AGREE
- gas base (Base L2): plumbline 0.006000895 gwei ($0.00018629232446055002 transfer) vs https://mainnet.base.org 0.006002 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.0003211656 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 672039972.738958 vs https://polygon.drpc.org 672039972.74 — AGREE
- supply USDC on base (Base USDC): plumbline 4185361005.74386 vs https://mainnet.base.org 4185361005.74 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9695355 vs ethplorer 9305279 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88771502 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-23T00:15:01.733Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.077099164 gwei ($0.0024903107071163996 transfer) vs https://rpc.mevblocker.io 0.077099 gwei — AGREE
- gas base (Base L2): plumbline 0.006133427 gwei ($0.00019811030544269998 transfer) vs https://mainnet.base.org 0.006132 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 277.019807167 gwei ($0.00033118549006236353 transfer) vs https://polygon.drpc.org 277.019807 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 671480124.520825 vs https://polygon.drpc.org 671480124.52 — AGREE
- supply USDC on base (Base USDC): plumbline 4201250848.592637 vs https://mainnet.base.org 4201250848.59 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9697057 vs ethplorer 9307140 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88790280 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-23T04:15:01.392Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.058981789 gwei ($0.00187604732853447 transfer) vs https://rpc.mevblocker.io 0.058982 gwei — AGREE
- gas base (Base L2): plumbline 0.006023321 gwei ($0.00019158515641083 transfer) vs https://mainnet.base.org 0.006027 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00032299575 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 670157837.568718 vs https://polygon.drpc.org 670157837.57 — AGREE
- supply USDC on base (Base USDC): plumbline 4203239634.556678 vs https://mainnet.base.org 4203239634.56 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9697725 vs ethplorer 9307790 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88815212 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-23T08:15:01.392Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.072379469 gwei ($0.00231322539160461 transfer) vs https://rpc.mevblocker.io 0.072379 gwei — AGREE
- gas base (Base L2): plumbline 0.006010931 gwei ($0.00019210749137139 transfer) vs https://mainnet.base.org 0.006015 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00032599874999999996 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 670720955.478798 vs https://polygon.drpc.org 670720955.48 — AGREE
- supply USDC on base (Base USDC): plumbline 4138245812.56235 vs https://mainnet.base.org 4138245812.56 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9697661 vs ethplorer 9308112 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88848724 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-23T12:15:01.883Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.716144195 gwei ($0.02289135583424235 transfer) vs https://rpc.mevblocker.io 0.716144 gwei — AGREE
- gas base (Base L2): plumbline 0.006027502 gwei ($0.00019266747400446 transfer) vs https://mainnet.base.org 0.006029 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00032790449999999996 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 669799537.18284 vs https://polygon.drpc.org 669799537.18 — AGREE
- supply USDC on base (Base USDC): plumbline 4150311668.077444 vs https://mainnet.base.org 4150311668.08 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9700410 vs ethplorer 9310230 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88902989 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-23T16:15:02.035Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.509513744 gwei ($0.01603106530379424 transfer) vs https://rpc.mevblocker.io 0.509514 gwei — AGREE
- gas base (Base L2): plumbline 0.00603254 gwei ($0.0001898045809884 transfer) vs https://mainnet.base.org 0.006035 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00032241824999999997 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 670871170.728968 vs https://polygon.drpc.org 670871170.73 — AGREE
- supply USDC on base (Base USDC): plumbline 4217112010.456815 vs https://mainnet.base.org 4217112010.46 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9704302 vs ethplorer 9314070 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88951835 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-23T20:15:01.744Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.125262386 gwei ($0.003982960571898841 transfer) vs https://rpc.mevblocker.io 0.125262 gwei — AGREE
- gas base (Base L2): plumbline 0.00604408 gwei ($0.00019218324911520003 transfer) vs https://mainnet.base.org 0.006042 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.0003305736 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 670079545.380884 vs https://polygon.drpc.org 670079545.38 — AGREE
- supply USDC on base (Base USDC): plumbline 4210333279.081903 vs https://mainnet.base.org 4210333279.08 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9706091 vs ethplorer 9316093 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88978315 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-24T00:15:01.194Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.082206494 gwei ($0.00263394045926676 transfer) vs https://rpc.mevblocker.io 0.082206 gwei — AGREE
- gas base (Base L2): plumbline 0.006012304 gwei ($0.00019263746680416 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 279.375 gwei ($0.00033048106875 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 673580696.189754 vs https://polygon.drpc.org 673580696.19 — AGREE
- supply USDC on base (Base USDC): plumbline 4216793519.726395 vs https://mainnet.base.org 4216793519.73 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9708050 vs ethplorer 9318157 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 88992110 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-24T04:15:01.377Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.076890413 gwei ($0.0024680830686672297 transfer) vs https://rpc.mevblocker.io 0.076890 gwei — AGREE
- gas base (Base L2): plumbline 0.006004334 gwei ($0.00019273137580914001 transfer) vs https://mainnet.base.org 0.006009 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00032507475 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 674393538.097401 vs https://polygon.drpc.org 674393538.10 — AGREE
- supply USDC on base (Base USDC): plumbline 4230263521.80408 vs https://mainnet.base.org 4230263521.80 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9707814 vs ethplorer 9317918 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89012486 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-24T08:15:01.424Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.113913266 gwei ($0.0037310809405842003 transfer) vs https://rpc.mevblocker.io 0.113913 gwei — AGREE
- gas base (Base L2): plumbline 0.006954411 gwei ($0.00022778269157069998 transfer) vs https://mainnet.base.org 0.006938 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.00033061875 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677540693.381568 vs https://polygon.drpc.org 677540693.38 — AGREE
- supply USDC on base (Base USDC): plumbline 4229731429.995132 vs https://mainnet.base.org 4229731430.00 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9709037 vs ethplorer 9319162 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89055124 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-24T12:15:01.671Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.106360661 gwei ($0.00348790430109198 transfer) vs https://rpc.mevblocker.io 0.106361 gwei — AGREE
- gas base (Base L2): plumbline 0.006036603 gwei ($0.00019795940876754002 transfer) vs https://mainnet.base.org 0.006037 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00033680639999999996 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677914779.605237 vs https://polygon.drpc.org 677914779.61 — AGREE
- supply USDC on base (Base USDC): plumbline 4233559583.553226 vs https://mainnet.base.org 4233559583.55 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9709262 vs ethplorer 9319354 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89108647 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-24T16:15:01.504Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006 gwei ($0.00019941138 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.0003341415 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 675174642.928389 vs https://polygon.drpc.org 675174642.93 — AGREE
- supply USDC on base (Base USDC): plumbline 4243538546.565778 vs https://mainnet.base.org 4243538546.57 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9711984 vs ethplorer 9322026 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89148359 vs source GeckoTerminal — AGREE

**Result: 10/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-24T20:15:01.268Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.232347985 gwei ($0.00746656058497125 transfer) vs https://rpc.mevblocker.io 0.232348 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.0001928115 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.0003284568 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677016658.794828 vs https://polygon.drpc.org 677016658.79 — AGREE
- supply USDC on base (Base USDC): plumbline 4232480459.394526 vs https://mainnet.base.org 4232480459.39 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9713377 vs ethplorer 9323402 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89181755 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-25T00:15:01.620Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006 gwei ($0.0001960623 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 276.875 gwei ($0.00033287296875000004 transfer) vs https://polygon.drpc.org 278.750000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 679068737.480132 vs https://polygon.drpc.org 679068737.48 — AGREE
- supply USDC on base (Base USDC): plumbline 4232752038.53847 vs https://mainnet.base.org 4232752038.54 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9714276 vs ethplorer 9324410 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89194186 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-25T04:15:01.623Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.071760103 gwei ($0.00235871224714923 transfer) vs https://rpc.mevblocker.io 0.071760 gwei — AGREE
- gas base (Base L2): plumbline 0.006001834 gwei ($0.00019727674249794 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.0003295215 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 678510394.226511 vs https://polygon.drpc.org 678510394.23 — AGREE
- supply USDC on base (Base USDC): plumbline 4238862796.062258 vs https://mainnet.base.org 4238862796.06 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9713964 vs ethplorer 9324069 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89219727 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-25T08:15:01.164Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.096845175 gwei ($0.0032074046978557503 transfer) vs https://rpc.mevblocker.io 0.096845 gwei — AGREE
- gas base (Base L2): plumbline 0.006015888 gwei ($0.00019923953292431997 transfer) vs https://mainnet.base.org 0.006005 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 276.25 gwei ($0.0003335138625 transfer) vs https://polygon.drpc.org 277.500000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677303560.001503 vs https://polygon.drpc.org 677303560.00 — AGREE
- supply USDC on base (Base USDC): plumbline 4242394069.716456 vs https://mainnet.base.org 4242394069.72 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9714534 vs ethplorer 9324619 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89266406 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-25T12:15:01.786Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.078126042 gwei ($0.0026421961775857203 transfer) vs https://rpc.mevblocker.io 0.078126 gwei — AGREE
- gas base (Base L2): plumbline 0.006000558 gwei ($0.00020293683137028002 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 277.789 gwei ($0.00033723862389 transfer) vs https://polygon.drpc.org 277.800000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 676669850.511624 vs https://polygon.drpc.org 676669850.51 — AGREE
- supply USDC on base (Base USDC): plumbline 4226634166.69098 vs https://mainnet.base.org 4226634166.69 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9715421 vs ethplorer 9325597 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89314793 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-25T13:46:17.293Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.077537306 gwei ($0.0025826203419786 transfer) vs https://rpc.mevblocker.io 0.077537 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019984859999999996 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 276.5 gwei ($0.00033155114999999997 transfer) vs https://polygon.drpc.org 278.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 676165948.049433 vs https://polygon.drpc.org 676165948.05 — AGREE
- supply USDC on base (Base USDC): plumbline 4227631087.986228 vs https://mainnet.base.org 4227631087.99 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9715873 vs ethplorer 9326024 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89332091 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-25T16:15:01.709Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.148534427 gwei ($0.00490722395614374 transfer) vs https://rpc.mevblocker.io 0.148534 gwei — AGREE
- gas base (Base L2): plumbline 0.00601174 gwei ($0.0001986135816588 transfer) vs https://mainnet.base.org 0.006020 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 277.5 gwei ($0.000331526475 transfer) vs https://polygon.drpc.org 277.500000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677366486.982168 vs https://polygon.drpc.org 677366486.98 — AGREE
- supply USDC on base (Base USDC): plumbline 4229273029.85853 vs https://mainnet.base.org 4229273029.86 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9716674 vs ethplorer 9326798 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89360683 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-25T20:15:01.727Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.067424882 gwei ($0.00222805320294354 transfer) vs https://rpc.mevblocker.io 0.067425 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019826981999999997 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 279.5 gwei ($0.00033244848 transfer) vs https://polygon.drpc.org 279.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 676849083.601114 vs https://polygon.drpc.org 676849083.60 — AGREE
- supply USDC on base (Base USDC): plumbline 4221666125.658224 vs https://mainnet.base.org 4221666125.66 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9718020 vs ethplorer 9328041 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89388855 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-26T00:15:01.753Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.105190799 gwei ($0.00349403020247988 transfer) vs https://rpc.mevblocker.io 0.105191 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019929671999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00033533639999999996 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677316100.954857 vs https://polygon.drpc.org 677316100.95 — AGREE
- supply USDC on base (Base USDC): plumbline 4220621055.462449 vs https://mainnet.base.org 4220621055.46 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9717920 vs ethplorer 9328107 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89405550 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-26T04:15:01.859Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.070674435 gwei ($0.0023132463454736997 transfer) vs https://rpc.mevblocker.io 0.070674 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019638611999999998 transfer) vs https://mainnet.base.org 0.006002 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 275 gwei ($0.0003262875 transfer) vs https://polygon.drpc.org 275.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677322836.847186 vs https://polygon.drpc.org 677322836.85 — AGREE
- supply USDC on base (Base USDC): plumbline 4220297660.239702 vs https://mainnet.base.org 4220297660.24 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9717713 vs ethplorer 9327900 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89426011 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-26T08:15:01.485Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.078742476 gwei ($0.00259238577988908 transfer) vs https://rpc.mevblocker.io 0.078742 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019753398 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 277.4275 gwei ($0.000327245156175 transfer) vs https://polygon.drpc.org 277.775000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 676938498.628926 vs https://polygon.drpc.org 676938498.63 — AGREE
- supply USDC on base (Base USDC): plumbline 4218828856.919811 vs https://mainnet.base.org 4218828856.92 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9718152 vs ethplorer 9328414 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89456804 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-26T12:15:01.601Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 314000000000 gwei (314 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.08036692 gwei ($0.0026522120333268 transfer) vs https://rpc.mevblocker.io 0.080367 gwei — AGREE
- gas base (Base L2): plumbline 0.006001974 gwei ($0.00019807288454646 transfer) vs https://mainnet.base.org 0.006001 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 277.77 gwei ($0.00032747416380000006 transfer) vs https://polygon.drpc.org 277.775000 gwei — AGREE
- supply USDT: ERROR — all endpoints failed for eth_call: This operation was aborted
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677200120.738771 vs https://polygon.drpc.org 677200120.74 — AGREE
- supply USDC on base (Base USDC): plumbline 4217210344.367344 vs https://mainnet.base.org 4217210344.37 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9719202 vs ethplorer 9329357 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89498484 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-26T16:15:01.704Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 315000000000 gwei (315 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum: ERROR — all endpoints failed for eth_gasPrice: This operation was aborted
- gas base (Base L2): plumbline 0.006 gwei ($0.00019823201999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 276.275 gwei ($0.00032542155975000004 transfer) vs https://polygon.drpc.org 276.275000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677823168.583284 vs https://polygon.drpc.org 677823168.58 — AGREE
- supply USDC on base (Base USDC): plumbline 4217021112.940167 vs https://mainnet.base.org 4217021112.94 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9721104 vs ethplorer 9331250 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89548155 vs source GeckoTerminal — AGREE

**Result: 11/12 answers verified against independent ground truth.**


## Plumbline correctness self-test — 2026-12-26T20:15:02.020Z

- validator 1 (control — active genesis validator): plumbline eff 32000000000 gwei (32 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 206 (consolidated 0x02 validator >32 ETH (bounties#252)): plumbline eff 315000000000 gwei (315 ETH) / active_ongoing / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- validator 1731581 (slashed zero-balance validator (probe evidence)): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=true — lodestar AGREE (drift 0.000000 ETH)
- validator 1000000 (high index validator): plumbline eff 0 gwei (0 ETH) / withdrawal_done / slashed=false — lodestar AGREE (drift 0.000000 ETH)
- gas ethereum (Ethereum mainnet): plumbline 0.081580333 gwei ($0.0026978069534868898 transfer) vs https://rpc.mevblocker.io 0.081580 gwei — AGREE
- gas base (Base L2): plumbline 0.006 gwei ($0.00019841597999999998 transfer) vs https://mainnet.base.org 0.006000 gwei — AGREE
- gas polygon (Polygon PoS): plumbline 280 gwei ($0.00033075 transfer) vs https://polygon.drpc.org 280.000000 gwei — AGREE
- supply USDT on ethereum (Ethereum USDT): plumbline 80279376348.6282 vs https://rpc.mevblocker.io 80279376348.63 — AGREE
- supply USDT on polygon (Polygon USDT (chain-isolated, bounties#253)): plumbline 677584590.873709 vs https://polygon.drpc.org 677584590.87 — AGREE
- supply USDC on base (Base USDC): plumbline 4214162765.774888 vs https://mainnet.base.org 4214162765.77 — AGREE
- holders USDC on ethereum (Ethereum USDC (Blockscout vs Ethplorer)): plumbline 9722618 vs ethplorer 9332705 (ratio 1.042) — AGREE
- holders USDT on bsc (BSC USDT (GeckoTerminal sanity >50M)): plumbline 89571675 vs source GeckoTerminal — AGREE

**Result: 12/12 answers verified against independent ground truth.**

