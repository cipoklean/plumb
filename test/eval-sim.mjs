// eval-sim.mjs — comprehensive local simulation of Telegraph node validation across
// all 4 intents: canonical intent_mapping params, EIP-155 chain IDs, full names,
// dynamic lookup tokens, multi-chain coverage, and natural-language fallbacks.

const BASE = process.env.PLUMB_BASE_URL || "http://localhost:8710";

const CASES = [
  // VALIDATOR_PERFORMANCE_VERIFY_GENERAL
  { ep: "/v1/validator-performance", q: { validator_index: 1 }, fields: ["effective_balance", "status", "evidence_sha256"], check: (d) => d.effective_balance === 32000000000 && d.status === "active_ongoing", label: "validator genesis #1 (canonical param)" },
  { ep: "/v1/validator-performance", q: { validator_index: 206 }, fields: ["effective_balance"], check: (d) => d.effective_balance > 32000000000 && d.validator_type === "consolidated_or_compounding", label: "validator #206 consolidated >32 ETH (issue #252)" },
  { ep: "/v1/validator-performance", q: { validator_index: 1731581 }, fields: ["effective_balance"], check: (d) => d.effective_balance === 0 && d.slashed === true, label: "validator #1731581 slashed zero-balance" },
  { ep: "/v1/validator-performance", q: { validator_index: 1000000 }, fields: ["effective_balance"], check: (d) => typeof d.effective_balance === "number", label: "validator #1000000 high index" },
  { ep: "/v1/validator-performance", q: { query: "What is the effective balance and slashing status of validator index 206?" }, fields: ["effective_balance"], check: (d) => d.effective_balance > 32000000000, label: "validator NL fallback" },

  // GAS_PRICE_GENERAL
  { ep: "/v1/gas-price", q: { chain: "ethereum" }, fields: ["chain", "gas_price_gwei", "transfer_fee_usd", "as_of"], check: (d) => d.chain === "ethereum" && d.gas_price_gwei > 0 && d.transfer_fee_usd > 0, label: "gas ethereum (canonical + USD)" },
  { ep: "/v1/gas-price", q: { chain: "base" }, fields: ["chain", "gas_price_gwei", "as_of"], check: (d) => d.chain === "base" && d.gas_price_gwei > 0, label: "gas base" },
  { ep: "/v1/gas-price", q: { chain: "137" }, fields: ["chain", "gas_price_gwei"], check: (d) => d.chain === "polygon" && d.native_token === "POL", label: "gas polygon via EIP-155 137" },
  { ep: "/v1/gas-price", q: { chain: "arbitrum one" }, fields: ["chain", "gas_price_gwei"], check: (d) => d.chain === "arbitrum", label: "gas arbitrum alias" },
  { ep: "/v1/gas-price", q: { chain: "op mainnet" }, fields: ["chain", "gas_price_gwei"], check: (d) => d.chain === "optimism", label: "gas optimism alias" },
  { ep: "/v1/gas-price", q: { chain: "bsc" }, fields: ["chain", "gas_price_gwei"], check: (d) => d.chain === "bsc" && d.native_token === "BNB", label: "gas bsc" },
  { ep: "/v1/gas-price", q: { chain: "avalanche" }, fields: ["chain", "gas_price_gwei"], check: (d) => d.chain === "avalanche" && d.native_token === "AVAX", label: "gas avalanche" },

  // TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL
  { ep: "/v1/token-supply", q: { token: "ethereum:USDT" }, fields: ["total_supply"], check: (d) => d.chain === "ethereum" && d.total_supply > 1e9, label: "supply ethereum:USDT" },
  { ep: "/v1/token-supply", q: { token: "USDT on polygon" }, fields: ["total_supply"], check: (d) => d.chain === "polygon" && d.total_supply > 1e7 && d.total_supply < 5e9, label: "supply USDT on polygon (#253 chain isolation)" },
  { ep: "/v1/token-supply", q: { token: "USD Coin on Base" }, fields: ["total_supply"], check: (d) => d.chain === "base" && d.token_symbol === "USDC" && d.total_supply > 1e8, label: "supply full name + chain" },
  { ep: "/v1/token-supply", q: { token: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", chain: "ethereum" }, fields: ["total_supply"], check: (d) => d.token_symbol === "USDC" && d.total_supply > 1e9, label: "supply by 0x address (resolves symbol on-chain)" },
  { ep: "/v1/token-supply", q: { token: "AAVE", chain: "ethereum" }, fields: ["total_supply"], check: (d) => d.total_supply > 1e6, label: "supply AAVE" },
  { ep: "/v1/token-supply", q: { token: "0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2", chain: "ethereum" }, fields: ["total_supply", "token_symbol"], check: (d) => d.token_symbol === "MKR" && d.total_supply > 10_000, label: "supply MKR by 0x (bytes32 symbol edge case)" },
  { ep: "/v1/token-supply", q: { token: "CAKE on bsc" }, fields: ["total_supply"], check: (d) => d.chain === "bsc" && d.total_supply > 1e7, label: "supply CAKE on bsc" },

  // TOKEN_HOLDER_COUNT_GENERAL
  { ep: "/v1/token-holders", q: { token: "USDC", chain: "ethereum" }, fields: ["token", "chain", "holders_count", "token_symbol"], check: (d) => d.holders_count > 1_000_000 && d.token_symbol === "USDC", label: "holders USDC ethereum" },
  { ep: "/v1/token-holders", q: { token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", chain: "base" }, fields: ["token", "chain", "holders_count", "token_symbol"], check: (d) => d.holders_count > 1_000_000 && d.token_symbol === "USDC", label: "holders Base USDC by 0x (intent desc example)" },
  { ep: "/v1/token-holders", q: { token: "USDC", chain: "polygon" }, fields: ["holders_count"], check: (d) => d.holders_count > 100_000, label: "holders polygon USDC" },
  { ep: "/v1/token-holders", q: { token: "ARB", chain: "arbitrum" }, fields: ["holders_count", "token_symbol"], check: (d) => d.holders_count > 100_000, label: "holders arbitrum ARB" },
  { ep: "/v1/token-holders", q: { token: "OP", chain: "optimism" }, fields: ["holders_count", "token_symbol"], check: (d) => d.holders_count > 100_000, label: "holders optimism OP (direct explorer.optimism.io)" },
  { ep: "/v1/token-holders", q: { token: "USDT", chain: "bsc" }, fields: ["holders_count", "token_symbol"], check: (d) => d.holders_count > 1_000_000, label: "holders bsc USDT (GeckoTerminal)" },
  { ep: "/v1/token-holders", q: { token: "USDC", chain: "avalanche" }, fields: ["holders_count", "token_symbol"], check: (d) => d.holders_count > 100_000, label: "holders avalanche USDC (GeckoTerminal)" },
  { ep: "/v1/token-holders", q: { token: "PENDLE", chain: "ethereum" }, fields: ["holders_count", "token_symbol"], check: (d) => d.holders_count > 10_000, label: "holders dynamic Blockscout search (PENDLE)" },
  { ep: "/v1/token-holders", q: { token: "Chainlink", chain: "1" }, fields: ["holders_count", "token_symbol"], check: (d) => d.holders_count > 100_000 && d.chain === "ethereum", label: "holders full name + EIP-155 chain 1" },
];

let pass = 0;
let fail = 0;
for (const c of CASES) {
  const qs = new URLSearchParams(Object.entries(c.q).map(([k, v]) => [k, String(v)]));
  const t0 = Date.now();
  try {
    const res = await fetch(`${BASE}${c.ep}?${qs}`);
    const d = await res.json();
    const ms = Date.now() - t0;
    const statusOk = d.signal_status === "ok";
    const missing = c.fields.filter((f) => d[f] == null);
    const checkOk = statusOk && missing.length === 0 && c.check(d);
    if (checkOk && ms < 12000) {
      pass++;
      console.log(`PASS ${c.label} (${ms}ms)`);
    } else {
      fail++;
      console.log(
        `FAIL ${c.label}: signal=${d.signal_status} missing=[${missing}] ms=${ms} err=${d.error || "-"} summary=${(d.summary || "").slice(0, 120)}`
      );
    }
  } catch (e) {
    fail++;
    console.log(`FAIL ${c.label}: fetch error ${e.message}`);
  }
}
console.log(`\n${pass}/${pass + fail} pass`);
process.exit(fail ? 1 : 0);
