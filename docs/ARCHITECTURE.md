# Request path

```
HTTP GET/POST -> src/server.mjs
  -> strictParams (conflicting duplicates) + cross-alias agreement (single/oneScope)
  -> route module: gas.mjs | beacon.mjs | token.mjs | wallet.mjs | tvl.mjs
  -> src/rpc.mjs (JSON-RPC quorum/failover) or public indexer (Blockscout/GeckoTerminal/DefiLlama/coinbase)
  -> canonical bound checks -> signal_status envelope (HTTP 200, or 502-shaped error envelope)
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
