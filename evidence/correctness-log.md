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

