# Mission 14: Plumbline Chain delivery reconciliation

17 December 2026, 12:21:59–12:22:15 UTC. Operator-funded functional
checks using `@telegraphprotocol/telegraph-protocol-mcp@2.4.0` on
`eip155:11155111` (test USDC, escrow). These are not independent users.
This is a separate session from the six earlier comparison probes.

Each returned receipt matched the payer, intent, miner ID `6355`, receipt
hash and `10000` micro-USDC at the linked Telegraph delivery endpoint.
Spendable escrow went from 1.94 to 1.88, with 0.06 unbilled at capture.
That is evidence of delivery and accounting, not final settlement. No
new purchases are required to inspect the records.

| Route from client arguments | Intent and input | Historical result | Delivery |
|---|---|---|---|
| Pinned | `GAS_PRICE_GENERAL` Arbitrum One | 0.020042 gwei | [receipt](https://devnode.telegraphprotocol.com/v1/blocks/210/deliveries/0x52f5cd4fea224a92f84286d4c52425f41e7a522f733bf6339231bb6c4c923e00) |
| Pinned | `TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL` ether.fi ETH | 2321328.3255 | [receipt](https://devnode.telegraphprotocol.com/v1/blocks/210/deliveries/0x2ec1c563c13a87cce19629d9c229de8c541fbbd624cd53c62592b487d1318197) |
| Pinned | `VALIDATOR_PERFORMANCE_VERIFY_GENERAL` index 1 | 32000000000 gwei | [receipt](https://devnode.telegraphprotocol.com/v1/blocks/210/deliveries/0x88d4d87b992cafa764b270fc169a451be85bcd4615640818e216ad26cfcd8696) |
| Pinned | `WALLET_BALANCE_CHECK_GENERAL` public ENS fixture on Ethereum | 5.962761 ETH | [receipt](https://devnode.telegraphprotocol.com/v1/blocks/210/deliveries/0xc357f44f5e0850c4c69a90de428949f6a58be0f8e313b58d9c17fd40b2e84c89) |
| Pinned | `TVL_LOOKUP_GENERAL` Aave on Arbitrum | 335807832 USD | [receipt](https://devnode.telegraphprotocol.com/v1/blocks/210/deliveries/0x3a4cdfc1627136ce5a78a0cb482d2d63f20b3d6eb4bb77cc841506cbc3fae443) |
| Unpinned | `GAS_PRICE_GENERAL` Ethereum | 0.145985 gwei | [receipt](https://devnode.telegraphprotocol.com/v1/blocks/210/deliveries/0xe8a539019408ae156fe83269858a768edc43dde1b19db061c127e19925c2b1f4) |

The first five client calls used `telegraph_ask_miner` with
`miner: "plumbline-chain"`. The last used `telegraph_ask` with
`{"intent":"GAS_PRICE_GENERAL","params":{"chain":"ethereum"},"question":"What is the current live gas price in gwei on Ethereum mainnet?"}`.
Its signal hash was `0x188086763f2303500c37496b38f6c6dd4a72ea35652db5fb3a444c6687bf3d69`,
not its receipt hash. The node's delivery record does not independently
establish routing mode. Repeating the request is billable and may select
another provider or return a different price.
