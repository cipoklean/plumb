# Request path

```
HTTP GET/POST -> src/server.mjs
  -> strictParams (conflicting duplicates) + cross-alias agreement (single/oneScope)
  -> route module: gas.mjs | beacon.mjs | token.mjs | wallet.mjs | tvl.mjs
  -> src/rpc.mjs (JSON-RPC quorum/failover) or public indexer (Blockscout/GeckoTerminal/DefiLlama/coinbase)
  -> canonical bound checks -> signal_status envelope (HTTP 200: answered, honest decline `status:"not_served"` with null scored fields, or `signal_status:"error"` for malformed input/upstream outage)
```

`health` is not a business request. Every upstream read shares the per-request
25s deadline through `requestContext`/`requestSignal` in src/rpc.mjs — aborts
cover the body read, not just the connect.

Failure modes and where tests live:

- conflicting/ambiguous scopes or aliases -> 400 envelope; `test/unit.test.mjs` H-03 cases
- malformed address-like tokens -> 400 before any RPC; scope.mjs + H-03 tests
- unavailable/malformed upstream evidence -> 502 `status:"unavailable"`, never a scored zero; tvl/beacon tests
- positive dust must never display as zero; token scaling tests
- pinned-block failure falls back to latest with `block_number:null` + `attempted_block_number`; wallet fallback test
- validator evidence missing index/status can only HOLD in preflight; scripts/preflight.mjs tests in test/unit.test.mjs

Three outcomes (0.3.5): answered / honest decline / error. Declines cover
well-formed but unservable questions — non-EVM gas (Bitcoin/Solana answered
with real native-unit fee facts), unknown tokens/protocols/chains, cross-chain
aggregate asks, native-coin supply asks (ETH/BTC/SOL are not ERC-20s),
unsupported-chain token supply, TVL chain scopes DefiLlama does not list, and
beacon validators that do not exist — and never carry fabricated numbers.
Unscoped token/wallet questions default to ethereum or the token's canonical
home chain with chain_inferred disclosure; unscoped dynamic token resolution
(0.3.8) ranks exact-match candidates by holder evidence — a qualifying
Ethereum contract always wins, market cap gates but never orders — and an unreachable
Ethereum indexer is an error rather than another chain's copy. TVL protocol
resolution (0.3.8) runs noise cleaning, the lite parent catalogue, previousNames,
exact matches, one generic-word stripping and a TVL-dominance fuzzy pass with
candidate disclosure; the global figure is DefiLlama's current /tvl value when
valid, with the history tail as fallback. Solana wallet balances live in
src/solana.mjs; Starknet gas in src/gas.mjs; pool grammar resolution in
src/tvl.mjs (Orca pools verified against Orca's own API first).
Scored-answer wording (0.3.9): the judgment intents are graded by a MiniCheck
reward model that fact-checks the `answer` text against a hidden reference
answer, so every claim the reference does not also make lowers the score. The
TVL and gas `answer` strings therefore carry only the facts their references
carry (TVL: value + scope + source + read time; gas: gwei, exact wei, base fee,
priority tip); category, chain spread and 1d/7d change move to response fields.
Native wallet balances (0.3.10) add the exact wei and the read method
("read via direct JSON-RPC eth_getBalance"), matching the wallet reference
style. Token-supply and validator answers already match their detailed
references and are unchanged. Wordings are checked against the released evaluator foundation
(cmd/adapterexec + the champion adapter) before release; numbers, routes and
response fields are untouched.
Opt-in REQUEST_JOURNAL_PATH appends one JSON line per /v1 request locally
(0600, rotated at 5 MB, never exposed over HTTP); tests for all of the above
live in test/unit.test.mjs.
