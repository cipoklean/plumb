# Registering Plumb — runbook for the anjoman wallet

Everything is built, deployed, and self-verifying. What remains is one on-chain
transaction from the anjoman wallet. ~5 minutes.

## Prerequisites in that wallet

- Sepolia ETH for gas (a few cents worth)
- ≥ 1.10 test USDC for the bond ($1 first intent + $0.10 second — returned on deregister)
  — Anjoman faucet if needed

## Step 0 — push this repo, get the YAML URL

The YAML must be at a stable public URL whose bytes never change without an update.
Easiest: the raw GitHub URL of `miners/plumb.yaml` in the repo you create, e.g.

```
export YAML_URL="https://raw.githubusercontent.com/cipoklean/plumb/main/miners/plumb.yaml"
```

Verify the bytes match before hashing — the hash must be of the exact served bytes:

```bash
curl -sL "$YAML_URL" | sha256sum   # must equal: sha256sum miners/plumb.yaml
export YAML_HASH="0x$(curl -sL "$YAML_URL" | sha256sum | awk '{print $1}')"
```

## Step 1 — approve the bond and register

```bash
export DIAMOND="0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b"
export RPC="https://ethereum-sepolia-rpc.publicnode.com"
export USDC="0xcc194e1a843B658526D0D5C431f670028582Ae17"
export FEE_ADDRESS="0xYourAnjomanWallet"
export MIN_PRICE=10000   # $0.01 floor — the minimum allowed; demand multipliers apply above it
export MINER_PRIVATE_KEY="0x..."   # anjoman wallet key — never commit this

# 1. bond approval (1.2 USDC covers the $1.10 bond with headroom)
cast send "$USDC" "approve(address,uint256)" "$DIAMOND" 1200000 \
  --rpc-url "$RPC" --private-key "$MINER_PRIVATE_KEY"

# 2. dry run — free, returns your miner registrationId or the exact revert reason
cast call "$DIAMOND" \
  "registerMiner(string,bytes32,address,uint256,string[])(uint256)" \
  "$YAML_URL" "$YAML_HASH" "$FEE_ADDRESS" "$MIN_PRICE" \
  '["VALIDATOR_PERFORMANCE_VERIFY_GENERAL","GAS_PRICE_GENERAL"]' \
  --from "$(cast wallet address --private-key "$MINER_PRIVATE_KEY")" --rpc-url "$RPC"

# 3. register
cast send "$DIAMOND" \
  "registerMiner(string,bytes32,address,uint256,string[])" \
  "$YAML_URL" "$YAML_HASH" "$FEE_ADDRESS" "$MIN_PRICE" \
  '["VALIDATOR_PERFORMANCE_VERIFY_GENERAL","GAS_PRICE_GENERAL"]' \
  --rpc-url "$RPC" --private-key "$MINER_PRIVATE_KEY"
```

## Step 2 — watch activation

```bash
curl -s "https://devnode.telegraphprotocol.com/api/miners/<registrationId>" | jq .
```

The node fetches the YAML, sandbox-calls both endpoints (they are live at
`https://hermes-node.tail007e79.ts.net:8443` — already verified public), and moves
you to active. If the verdict is a rejection, the error string says exactly why —
fix, `updateMiner`, no need to re-register from scratch.

## Notes

- No API key to install: Plumb is keyless by design (ground truth is public).
- The endpoint must stay up until activation; it is a systemd service with
  `Restart=always` on the same VM that has run the comparator for 3+ days.
