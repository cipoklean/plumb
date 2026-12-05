// eval-sim.mjs — local simulation of node validation: varied natural-language
// questions per intent, the way a request builder might pass them. Every case
// must return signal_status "ok" with correct data, or a consciously-honest error.
const BASE = "http://localhost:8710";
const CASES = [
  // VALIDATOR — varied phrasings a builder might produce
  { ep: "/v1/validator-performance", q: { index: 1 }, expect: "ok", must: ["active"], label: "bare index" },
  { ep: "/v1/validator-performance", q: { index: 412903 }, expect: "ok", must: ["ETH"], label: "desc example index" },
  { ep: "/v1/validator-performance", q: { query: "What is the attestation effectiveness and uptime of validator index 412903 over the last 30 days, and has it ever been slashed?" }, expect: "ok", must: ["slashed"], label: "full NL question" },
  { ep: "/v1/validator-performance", q: { query: "has validator 1731581 ever been slashed" }, expect: "ok", must: ["HAS been slashed"], label: "slashed case NL" },
  { ep: "/v1/validator-performance", q: { query: "uptime of validator 1000000" }, expect: "ok", must: ["ETH"], label: "high index NL" },
  { ep: "/v1/validator-performance", q: { validator_index: 1 }, expect: "ok", must: [], label: "alias param" },
  // GAS
  { ep: "/v1/gas-price", q: { network: "ethereum" }, expect: "ok", must: ["gwei"], label: "gas eth" },
  { ep: "/v1/gas-price", q: { network: "polygon" }, expect: "ok", must: ["gwei"], label: "gas polygon" },
  { ep: "/v1/gas-price", q: { chain: "base" }, expect: "ok", must: ["gwei"], label: "gas chain alias" },
  { ep: "/v1/gas-price", q: { network: "bnb" }, expect: "ok", must: ["bsc"], label: "gas bnb alias" },
  // SUPPLY
  { ep: "/v1/token-supply", q: { token: "USDT" }, expect: "ok", must: ["total supply"], label: "supply symbol default chain" },
  { ep: "/v1/token-supply", q: { token: "USDC", network: "base" }, expect: "ok", must: ["base"], label: "supply base" },
  { ep: "/v1/token-supply", q: { query: "verify the total supply of 0xdAC17F958D2ee523a2206206994597C13D831ec7 on ethereum" }, expect: "ok", must: ["total supply"], label: "supply NL+address" },
  { ep: "/v1/token-supply", q: { query: "what is the total supply of SHIB" }, expect: "ok", must: ["SHIB"], label: "supply NL symbol" },
  { ep: "/v1/token-supply", q: { token: "WETH", network: "arbitrum" }, expect: "ok", must: ["arbitrum"], label: "supply arb" },
  // HOLDERS
  { ep: "/v1/token-holders", q: { token: "USDT" }, expect: "ok", must: ["holders"], label: "holders eth" },
  { ep: "/v1/token-holders", q: { token: "USDC", network: "base" }, expect: "ok", must: ["holders"], label: "holders base" },
  { ep: "/v1/token-holders", q: { query: "how many holders does UNI have" }, expect: "ok", must: ["holders"], label: "holders NL" },
];
let pass = 0, fail = 0;
for (const c of CASES) {
  const qs = new URLSearchParams(Object.entries(c.q).map(([k, v]) => [k, String(v)]));
  const t0 = Date.now();
  try {
    const res = await fetch(`${BASE}${c.ep}?${qs}`);
    const d = await res.json();
    const ms = Date.now() - t0;
    const statusOk = c.expect === "ok" ? d.signal_status === "ok" : d.signal_status === "error";
    const mustOk = c.must.every((m) => (d.summary || "").includes(m));
    const slow = ms > 8000;
    if (statusOk && mustOk && !slow) { pass++; console.log(`PASS ${c.label} (${ms}ms)`); }
    else {
      fail++;
      console.log(`FAIL ${c.label}: signal=${d.signal_status} mustMissing=${c.must.filter((m) => !(d.summary || "").includes(m))} ms=${ms} ${slow ? "SLOW" : ""} err=${d.error || "-"}`);
    }
  } catch (e) { fail++; console.log(`FAIL ${c.label}: fetch ${e.message}`); }
}
console.log(`\n${pass}/${pass + fail} pass`);
process.exit(fail ? 1 : 0);
