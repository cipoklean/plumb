// Offline unit tests — behavioral checks covering parsing, BigInt scaling,
// beacon epoch normalization, ABI string decoding, and YAML schema compliance.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { epochOrNull, normalizeValidatorId } from "../src/beacon.mjs";
import { normalizeGasChain, round6 } from "../src/gas.mjs";
import {
  normalizeChain,
  parseTokenAndChain,
  resolveTokenStatic,
  scaleTokenUnits,
  decodeAbiString,
  TOKENS,
} from "../src/token.mjs";
import { evidenceHash } from "../src/rpc.mjs";
import { decideValidator, decideToken } from "../scripts/preflight.mjs";

test("beacon epochOrNull maps uint64 max to null and keeps valid epochs", () => {
  assert.equal(epochOrNull("18446744073709551615"), null);
  assert.equal(epochOrNull(null), null);
  assert.equal(epochOrNull("0"), 0);
  assert.equal(epochOrNull("469939"), 469939);
});

test("gas chain normalization accepts canonical names, aliases, and EIP-155 IDs", () => {
  assert.equal(normalizeGasChain("ethereum"), "ethereum");
  assert.equal(normalizeGasChain("ETH"), "ethereum");
  assert.equal(normalizeGasChain("1"), "ethereum");
  assert.equal(normalizeGasChain("eip155:8453"), "base");
  assert.equal(normalizeGasChain("Polygon PoS"), "polygon");
  assert.equal(normalizeGasChain("42161"), "arbitrum");
  assert.equal(normalizeGasChain("OP Mainnet"), "optimism");
  assert.equal(normalizeGasChain("BNB Smart Chain"), "bsc");
  assert.equal(normalizeGasChain("43114"), "avalanche");
  assert.equal(normalizeGasChain("linea"), "linea");
  assert.equal(normalizeGasChain("59144"), "linea");
  assert.equal(normalizeGasChain("scroll"), "scroll");
  assert.equal(normalizeGasChain("gnosis"), "gnosis");
  assert.equal(normalizeGasChain("zksync era"), "zksync");
  assert.equal(normalizeGasChain("celo"), "celo");
  assert.equal(normalizeGasChain("mantle"), "mantle");
  assert.equal(normalizeGasChain("sonic"), "sonic");
  assert.throws(() => normalizeGasChain("solana"), /unsupported chain/);
});

test("parseTokenAndChain extracts chain from colon, 'on', parens, and addresses", () => {
  assert.deepEqual(parseTokenAndChain("ethereum:USDC", null), { tokenInput: "USDC", chain: "ethereum" });
  assert.deepEqual(parseTokenAndChain("USDC on base", null), { tokenInput: "USDC", chain: "base" });
  assert.deepEqual(parseTokenAndChain("USDT (polygon)", null), { tokenInput: "USDT", chain: "polygon" });
  assert.deepEqual(
    parseTokenAndChain("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 on Base", null),
    { tokenInput: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", chain: "base" }
  );
  assert.deepEqual(parseTokenAndChain("USD Coin", "arbitrum"), { tokenInput: "USD Coin", chain: "arbitrum" });
  assert.deepEqual(parseTokenAndChain("USDC", "8453"), { tokenInput: "USDC", chain: "base" });
  assert.throws(() => parseTokenAndChain("USDC on solana", null), /unsupported chain/);
  assert.throws(() => parseTokenAndChain("solana:USDC", null), /unsupported chain/);
  // a chain word alone is the chain only when the rest is a token we know there
  assert.deepEqual(parseTokenAndChain("Base USDC", null), { tokenInput: "USDC", chain: "base" });
  assert.equal(parseTokenAndChain("Polygon (POL / ex-MATIC)", null).chain, "ethereum");
  assert.equal(resolveTokenStatic(parseTokenAndChain("Polygon (POL / ex-MATIC)", null).tokenInput, "ethereum").address, TOKENS.ethereum.POL);
});

test("resolveTokenStatic maps symbols, full names, and chain-distinct contracts", () => {
  const ethUsdt = resolveTokenStatic("USDT", "ethereum");
  const polyUsdt = resolveTokenStatic("USDT", "polygon");
  assert.notEqual(ethUsdt.address, polyUsdt.address);
  assert.equal(resolveTokenStatic("USD Coin", "base").address, TOKENS.base.USDC);
  assert.equal(resolveTokenStatic("Tether USD", "bsc").address, TOKENS.bsc.USDT);
  assert.equal(resolveTokenStatic("Wrapped Ether", "ethereum").address, TOKENS.ethereum.WETH);
  assert.equal(resolveTokenStatic("0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", "ethereum").symbol, null);
  assert.equal(normalizeChain("10"), "optimism");
});

test("scaleTokenUnits uses exact BigInt math without float precision loss", () => {
  // 1,000,000,000,000,000 tokens with 18 decimals
  const raw = 999982324697637123456789012345678n;
  const scaled = scaleTokenUnits(raw, 18, 4);
  assert.equal(scaled.str, "999982324697637.1234");
  assert.equal(scaleTokenUnits(1000000n, 6).str, "1");
  assert.equal(scaleTokenUnits(1234567n, 6).str, "1.234567");
  assert.equal(round6(0.00591234), 0.005912);
});

test("decodeAbiString decodes both standard ABI string and bytes32 symbols", () => {
  // bytes32 "MKR\0..."
  const bytes32Hex = "0x4d4b52" + "0".repeat(58);
  assert.equal(decodeAbiString(bytes32Hex), "MKR");
  // ABI dynamic string "USDC"
  const offset = "0".repeat(62) + "20";
  const len = "0".repeat(62) + "04";
  const data = "55534443" + "0".repeat(56);
  assert.equal(decodeAbiString("0x" + offset + len + data), "USDC");
  assert.equal(decodeAbiString("0x"), null);
});

test("evidenceHash produces deterministic 64-char lowercase hex SHA-256", () => {
  const h1 = evidenceHash({ a: 1, b: "x" });
  const h2 = evidenceHash({ a: 1, b: "x" });
  assert.equal(h1, h2);
  assert.match(h1, /^[0-9a-f]{64}$/);
});

test("miners/plumb.yaml declares all 4 canonical intents, params, and intent_mapping", () => {
  const y = readFileSync(new URL("../miners/plumb.yaml", import.meta.url), "utf8");
  for (const needle of [
    "slug: plumbline",
    "VALIDATOR_PERFORMANCE_VERIFY_GENERAL",
    "GAS_PRICE_GENERAL",
    "TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL",
    "TOKEN_HOLDER_COUNT_GENERAL",
    "name: validator_index",
    "name: chain",
    "name: token",
    "intent_mapping:",
    "effective_balance:",
    "gas_price_gwei:",
    "total_supply:",
    "holders_count:",
    "status_path: signal_status",
  ]) {
    assert.ok(y.includes(needle), `YAML missing expected entry: ${needle}`);
  }
});

test("preflight decision policy: PASS healthy/0x02, REJECT slashed/zero/concentrated, HOLD on error/high gas", () => {
  assert.equal(
    decideValidator({ validator: { signal_status: "ok", validator_index: 206, status: "active_ongoing", slashed: false, effective_balance: 314000000000, validator_type: "consolidated_or_compounding" }, gas: { signal_status: "ok", gas_price_gwei: 0.2 } }).decision,
    "PASS"
  );
  assert.equal(
    decideValidator({ validator: { signal_status: "ok", validator_index: 1731581, status: "withdrawal_done", slashed: true, effective_balance: 0 } }).decision,
    "REJECT"
  );
  assert.equal(
    decideValidator({ validator: { signal_status: "error", error: "timeout" } }).decision,
    "HOLD"
  );
  assert.equal(
    decideToken({ supply: { signal_status: "ok", chain: "polygon", total_supply: 769000000 }, holders: { signal_status: "ok", holders_count: 500000, token_symbol: "USDT" }, gas: { signal_status: "ok", chain: "polygon", gas_price_gwei: 250 } }).decision,
    "PASS"
  );
  assert.equal(
    decideToken({ supply: { signal_status: "ok", chain: "ethereum", total_supply: 1000000 }, holders: { signal_status: "ok", holders_count: 12 }, gas: { signal_status: "ok", chain: "ethereum", gas_price_gwei: 1 } }).decision,
    "REJECT"
  );
  assert.equal(
    decideToken({ supply: { signal_status: "error", error: "unsupported chain" }, holders: { signal_status: "error" } }).decision,
    "HOLD"
  );
});

test("validator id: plain, float and exponent forms of an integer are accepted; anything else is refused", () => {
  assert.equal(normalizeValidatorId("1731581"), "1731581");
  assert.equal(normalizeValidatorId("1.731581e+06"), "1731581");
  assert.equal(normalizeValidatorId("206.0"), "206");
  assert.equal(normalizeValidatorId("#42"), "42");
  assert.equal(normalizeValidatorId("1.5"), null);
  assert.equal(normalizeValidatorId("-3"), null);
  assert.equal(normalizeValidatorId("abc"), null);
  assert.equal(normalizeValidatorId(""), null);
});
