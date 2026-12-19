# plumb

## Verification

```sh
node --test test/*.test.mjs
PLUMB_URL=http://127.0.0.1:28710 EDGAR_URL=http://127.0.0.1:28715 HEALTHCHECK_URL='' bash scripts/external-canary.sh
```

## Flow and constraints

src/server.mjs -> scope and route module -> src/rpc.mjs or public indexer -> signal_status; three outcomes (answered / not_served decline / error); unscoped chains default with chain_inferred disclosure; health is not a business request. Never run bare node --test, never stop a service by matching process names, and never publish raw operator logs. See docs/ARCHITECTURE.md.
