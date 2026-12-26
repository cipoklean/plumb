// Offline unit tests — behavioral checks covering parsing, BigInt scaling,
// beacon epoch normalization, ABI string decoding, and YAML schema compliance.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { epochOrNull, normalizeValidatorId } from "../src/beacon.mjs";
import { GAS_CHAINS, normalizeGasChain, computeQuorumConfidence, round6, gasPrice, starknetGas } from "../src/gas.mjs";
import {
  normalizeChain,
  parseTokenAndChain,
  parseTokenRequest,
  resolveTokenStatic,
  scaleTokenUnits,
  decodeAbiString,
  parseDecimalsHex,
  formatExactDecimal,
  TOKENS,
} from "../src/token.mjs";
import { ensNamehash, keccak256Hex, isValidEvmAddress, validateEnsName, extractWalletParamsFromQuery, walletBalance } from "../src/wallet.mjs";
import { solanaNativeBalance, solanaSplBalance } from "../src/solana.mjs";
import { resolveTokenAcrossChains } from "../src/token.mjs";
import { journalWrite } from "../src/journal.mjs";
import { mkdtempSync, readFileSync as readFileSync2, existsSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetTvlCache } from "../src/tvl.mjs";
import { extractCleanChainTvls, parseTvlQuery, resolveProtocolSlug, tvlLookup, usdApprox, usdPhrase } from "../src/tvl.mjs";
import { evidenceHash, requestContext, rpcCall, RpcError } from "../src/rpc.mjs";
import { tokenSupply, groupThousands } from "../src/token.mjs";
import { validatorPerformance, normalizeValidatorId as normVid } from "../src/beacon.mjs";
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

test("gas chain aliases ignore loose prefixes and suffixes", () => {
  const table = [
    ["On Base", "base"],
    ["on the Base network", "base"],
    ["Base mainnet", "base"],
    ["base chain", "base"],
    ["OP Mainnet", "optimism"],
    ["Optimism", "optimism"],
    ["OP", "optimism"],
    ["the optimism network", "optimism"],
    ["Arbitrum One", "arbitrum"],
    ["Arb", "arbitrum"],
    ["on arbitrum one", "arbitrum"],
    ["Ethereum", "ethereum"],
    ["ETH mainnet", "ethereum"],
    ["mainnet", "ethereum"],
    ["the ethereum chain", "ethereum"],
    ["Polygon PoS", "polygon"],
    ["Matic", "polygon"],
    ["BNB Chain", "bsc"],
    ["BSC", "bsc"],
    ["on BNB Chain", "bsc"],
  ];
  for (const [input, expected] of table) {
    assert.equal(normalizeGasChain(input), expected, input);
  }
  for (const chain of Object.keys(GAS_CHAINS)) {
    assert.equal(normalizeGasChain(chain.toUpperCase()), chain, chain);
  }
});

test("non-EVM gas asks decline with a clear no-gwei reason", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("down", { status: 500 });
  t.after(() => { globalThis.fetch = realFetch; });
  const table = [
    ["Near Protocol", "Near Protocol"],
    ["Near", "Near Protocol"],
    ["Tron", "Tron"],
    ["Cosmos", "Cosmos"],
    ["Bitcoin", "Bitcoin"],
    ["Solana", "Solana"],
  ];
  for (const [input, label] of table) {
    const out = await gasPrice(input);
    assert.equal(out.status, "not_served", input);
    assert.equal(out.gas_price_gwei, null, input);
    assert.match(out.answer, new RegExp(`${label} is not an EVM chain and has no gas price in gwei`), input);
  }
});

test("0.3.6: decorated chain phrases resolve through the shared chain-phrase resolver", async (t) => {
  // The exact node-shaped decorations from epoch 229: parenthesized aliases,
  // chain ids and descriptive noise must resolve to the canonical chain.
  const table = [
    ["BNB Smart Chain (BSC, chain 56)", "bsc"],
    ["Polygon PoS (chain 137)", "polygon"],
    ["OP Mainnet (Optimism)", "optimism"],
    ["Avalanche C-Chain (43114)", "avalanche"],
    ["Base (Coinbase L2)", "base"],
    ["Arbitrum One (chain id 42161)", "arbitrum"],
    ["Ethereum Mainnet (ETH)", "ethereum"],
    ["Sei (EVM)", "sei"],
    ["Ethereum (L1)", "ethereum"],
    ["eip155:8453", "base"],
  ];
  for (const [input, expected] of table) {
    assert.equal(normalizeGasChain(input), expected, input);
  }
  // Two different known chains in one phrase are a conflict error, never a pick.
  assert.throws(() => normalizeGasChain("Base (Arbitrum)"), (e) => {
    assert.equal(e.http, 400);
    assert.equal(e.conflict, true);
    assert.match(e.message, /conflicting chains/);
    return true;
  });
  // Nothing resolvable keeps the existing unknown-chain behaviour.
  assert.throws(() => normalizeGasChain("Foo (Bar)"), /unsupported chain/);
  // Undecorated inputs are unchanged.
  assert.equal(normalizeGasChain("ethereum"), "ethereum");
  assert.equal(normalizeGasChain("base"), "base");
  assert.throws(() => normalizeGasChain("solana"), /unsupported chain/);

  // Non-EVM decorated chains take the existing decline paths, never an error.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    const mk = (obj) => new Response(JSON.stringify(obj), { status: 200 });
    if (u.includes("mempool.space")) return mk({ fastestFee: 12, halfHourFee: 9, hourFee: 6 });
    if (u.includes("blockstream.info")) return mk({ "1": 12 });
    if (u.includes("api.mainnet-beta.solana.com") || u.includes("solana-rpc")) {
      const body = JSON.parse(init?.body || "{}");
      if (body.method === "getRecentPrioritizationFees") {
        return mk({ jsonrpc: "2.0", id: 1, result: [{ prioritizationFee: 5000, slot: 1 }] });
      }
      return mk({ jsonrpc: "2.0", id: 1, result: null });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const sol = await gasPrice("Solana (SOL)");
  assert.equal(sol.signal_status ?? "ok", "ok");
  assert.equal(sol.status, "not_served");
  assert.equal(sol.gas_price_gwei, null);
  assert.match(sol.answer, /lamports/i);
  const btc = await gasPrice("Bitcoin (BTC)");
  assert.equal(btc.status, "not_served");
  assert.equal(btc.gas_price_gwei, null);
  assert.match(btc.answer, /sat\/vB/);
});

test("0.3.6: token supply resolves a decorated chain scope to its canonical chain", async (t) => {
  stubErc20Rpc(t);
  const out = await tokenSupply("USDC on BNB Smart Chain (BSC, chain 56)", null);
  assert.equal(out.chain, "bsc");
  assert.equal(out.chain_inferred, false);
  assert.equal(out.token.toLowerCase(), "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d");
});

test("0.3.6: wallet chain param accepts decorated phrases", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init?.body || "{}");
    const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
    if (body.method === "eth_blockNumber") return mk("0x100");
    if (body.method === "eth_getBalance") return mk("0xde0b6b3a7640000"); // 1 ether
    if (body.method === "eth_chainId") return mk("0x89");
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32601, message: "nf" } }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await walletBalance("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "Polygon PoS (chain 137)", null);
  assert.equal(out.chain, "polygon");
  assert.equal(out.signal_status ?? "ok", "ok");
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
  const freshNow = new Date().toISOString();
  assert.equal(
    decideValidator({
      validator: { signal_status: "ok", validator_index: 206, chain: "ethereum", status: "active_ongoing", slashed: false, effective_balance: 314000000000, validator_type: "consolidated_or_compounding", as_of: freshNow },
      gas: { signal_status: "ok", chain: "ethereum", gas_price_gwei: 0.2, as_of: freshNow },
      expectedIndex: 206,
    }).decision,
    "PASS"
  );
  assert.equal(
    decideValidator({ validator: { signal_status: "ok", validator_index: 1731581, chain: "ethereum", status: "withdrawal_done", slashed: true, effective_balance: 0 }, gas: { signal_status: "ok", chain: "ethereum", gas_price_gwei: 1, as_of: freshNow }, expectedIndex: 1731581 }).decision,
    "REJECT"
  );
  assert.equal(
    decideValidator({ validator: { signal_status: "error", error: "timeout" } }).decision,
    "HOLD"
  );
  assert.equal(
    decideToken({
      supply: { signal_status: "ok", chain: "polygon", token: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", token_symbol: "USDT", total_supply: 769000000, block_pinned: true, verdict: "verified", as_of: freshNow },
      holders: { signal_status: "ok", holders_count: 500000, token_symbol: "USDT", chain: "polygon", token: "0xc2132d05d31c914a87c6611c10748aeb04b58e8f", verdict: "verified", as_of: freshNow },
      gas: { signal_status: "ok", chain: "polygon", gas_price_gwei: 250, as_of: freshNow },
      expectedChain: "polygon",
      expectedToken: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    }).decision,
    "PASS"
  );
  assert.equal(
    decideToken({
      supply: { signal_status: "ok", chain: "ethereum", token: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", token_symbol: "USDC", total_supply: 1000000, block_pinned: true, verdict: "verified", as_of: freshNow },
      holders: { signal_status: "ok", holders_count: 12, chain: "ethereum", token: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", verdict: "verified", as_of: freshNow },
      gas: { signal_status: "ok", chain: "ethereum", gas_price_gwei: 1, as_of: freshNow },
      expectedChain: "ethereum",
      expectedToken: "USDC",
    }).decision,
    "REJECT"
  );
  assert.equal(
    decideToken({ supply: { signal_status: "error", error: "unsupported chain" }, holders: { signal_status: "error" }, expectedChain: "solana" }).decision,
    "HOLD"
  );
});

test("preflight H-05 gates: missing/stale/unpinned/mismatched evidence never passes", () => {
  const freshNow = new Date().toISOString();
  const okV = { signal_status: "ok", validator_index: 206, chain: "ethereum", status: "active_ongoing", slashed: false, effective_balance: 32000000000, as_of: freshNow };
  const okG = { signal_status: "ok", chain: "ethereum", gas_price_gwei: 1, as_of: freshNow };
  // missing status (registered output maps only effective_balance) -> HOLD
  assert.equal(decideValidator({ validator: { ...okV, status: undefined }, gas: okG, expectedIndex: 206 }).decision, "HOLD");
  // missing index -> HOLD
  assert.equal(decideValidator({ validator: { ...okV, validator_index: undefined }, gas: okG, expectedIndex: 206 }).decision, "HOLD");
  // wrong index -> HOLD
  assert.equal(decideValidator({ validator: { ...okV, validator_index: 207 }, gas: okG, expectedIndex: 206 }).decision, "HOLD");
  // stale gas -> HOLD
  assert.equal(decideValidator({ validator: okV, gas: { ...okG, as_of: "2020-01-01T00:00:00Z" }, expectedIndex: 206 }).decision, "HOLD");
  // missing slashed flag -> HOLD
  assert.equal(decideValidator({ validator: { ...okV, slashed: undefined }, gas: okG, expectedIndex: 206 }).decision, "HOLD");
  // non-active status neither exited nor active_ongoing -> HOLD
  assert.equal(decideValidator({ validator: { ...okV, status: "pending_initialized" }, gas: okG, expectedIndex: 206 }).decision, "HOLD");
  // zero effective balance -> REJECT
  assert.equal(decideValidator({ validator: { ...okV, effective_balance: 0 }, gas: okG, expectedIndex: 206 }).decision, "REJECT");

  const okS = { signal_status: "ok", chain: "ethereum", token: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", token_symbol: "USDC", total_supply: 1000, block_pinned: true, verdict: "verified", as_of: freshNow };
  const okH = { signal_status: "ok", holders_count: 5000, chain: "ethereum", token: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", token_symbol: "USDC", verdict: "verified", as_of: freshNow };
  const tokArgs = { expectedChain: "ethereum", expectedToken: "USDC" };
  // positive baseline: complete fresh proof passes
  assert.equal(decideToken({ supply: okS, holders: okH, gas: okG, ...tokArgs }).decision, "PASS");
  // unpinned supply -> HOLD
  assert.equal(decideToken({ supply: { ...okS, block_pinned: false, verdict: "unpinned_latest" }, holders: okH, gas: okG, ...tokArgs }).decision, "HOLD");
  // chain mismatch -> HOLD
  assert.equal(decideToken({ supply: { ...okS, chain: "base" }, holders: okH, gas: okG, ...tokArgs }).decision, "HOLD");
  // missing holders -> HOLD
  assert.equal(decideToken({ supply: okS, holders: { signal_status: "error" }, gas: okG, ...tokArgs }).decision, "HOLD");
  // missing holder chain -> HOLD
  assert.equal(decideToken({ supply: okS, holders: { ...okH, chain: undefined }, gas: okG, ...tokArgs }).decision, "HOLD");
  // missing holder contract -> HOLD
  assert.equal(decideToken({ supply: okS, holders: { ...okH, token: undefined }, gas: okG, ...tokArgs }).decision, "HOLD");
  // missing holder verdict -> HOLD
  assert.equal(decideToken({ supply: okS, holders: { ...okH, verdict: undefined }, gas: okG, ...tokArgs }).decision, "HOLD");
  // fractional holders count -> HOLD
  assert.equal(decideToken({ supply: okS, holders: { ...okH, holders_count: 5000.5 }, gas: okG, ...tokArgs }).decision, "HOLD");
  // missing target -> HOLD
  assert.equal(decideToken({ supply: okS, holders: okH, gas: okG, expectedChain: "ethereum" }).decision, "HOLD");
  // stale gas -> HOLD
  assert.equal(decideToken({ supply: okS, holders: okH, gas: { ...okG, as_of: "2020-01-01T00:00:00Z" }, ...tokArgs }).decision, "HOLD");
  // zero supply -> REJECT
  assert.equal(decideToken({ supply: { ...okS, total_supply: 0 }, holders: okH, gas: okG, ...tokArgs }).decision, "REJECT");
  // missing expectedIndex -> HOLD
  assert.equal(decideValidator({ validator: okV, gas: okG }).decision, "HOLD");
  // boolean true effective balance -> HOLD
  assert.equal(decideValidator({ validator: { ...okV, effective_balance: true }, gas: okG, expectedIndex: 206 }).decision, "HOLD");
});

test("gas chain normalization tolerates real-world L1/L2 aliases and still rejects non-EVM", () => {
  assert.equal(normalizeGasChain("Arbitrum One Layer 2"), "arbitrum");
  assert.equal(normalizeGasChain("Arbitrum L2"), "arbitrum");
  assert.equal(normalizeGasChain("Base Layer 2"), "base");
  assert.equal(normalizeGasChain("Base L2"), "base");
  assert.equal(normalizeGasChain("Optimism Layer 2"), "optimism");
  assert.equal(normalizeGasChain("OP Mainnet L2"), "optimism");
  assert.equal(normalizeGasChain("Ethereum Layer 1"), "ethereum");
  assert.equal(normalizeGasChain("Ethereum L1"), "ethereum");
  assert.equal(normalizeGasChain("Polygon PoS Mainnet"), "polygon");
  assert.equal(normalizeGasChain("Binance Smart Chain Mainnet"), "bsc");
  assert.equal(normalizeGasChain("Avalanche C Chain"), "avalanche");
  assert.equal(normalizeGasChain("base-sepolia"), "base-sepolia");
  assert.throws(() => normalizeGasChain("solana"), /unsupported chain/);
  assert.throws(() => normalizeGasChain("Solana L1"), /unsupported chain/);
  assert.throws(() => normalizeGasChain("bitcoin"), /unsupported chain/);
});

test("token normalizeChain accepts the same L1/L2 aliases", () => {
  assert.equal(normalizeChain("Arbitrum One Layer 2"), "arbitrum");
  assert.equal(normalizeChain("Base L2"), "base");
  assert.equal(normalizeChain("Optimism Layer 2"), "optimism");
  assert.equal(normalizeChain("Ethereum L1"), "ethereum");
  assert.throws(() => normalizeChain("solana"), /unsupported chain/);
});

test("computeQuorumConfidence is honest about agreement, spread and lone peers", () => {
  const gwei = (n) => BigInt(n) * 1_000_000_000n;
  const same = computeQuorumConfidence([gwei(20), gwei(20)]);
  assert.equal(same.confidence, 1.0);
  assert.equal(same.quorum_agreed, true);
  assert.equal(same.spread_ratio, 0);
  assert.equal(same.median_wei, gwei(20));
  assert.equal(same.sources_responded, 2);
  assert.equal(same.sources_agreed, 2);
  const close = computeQuorumConfidence([gwei(20), gwei(21)]);
  assert.equal(close.confidence, 1.0);
  assert.equal(close.quorum_agreed, true);
  assert.equal(close.sources_agreed, 2);
  const wide = computeQuorumConfidence([gwei(20), gwei(60)]);
  assert.equal(wide.confidence, 0.85);
  assert.equal(wide.quorum_agreed, false);
  assert.equal(wide.sources_responded, 2);
  assert.equal(wide.sources_agreed, 0);
  assert.ok(wide.spread_ratio > 0);
  const single = computeQuorumConfidence([gwei(20)]);
  assert.equal(single.confidence, 0.8);
  assert.equal(single.quorum_agreed, false);
  assert.equal(single.sources_responded, 1);
  assert.equal(single.sources_agreed, 0);
  assert.equal(single.median_wei, gwei(20));
  const empty = computeQuorumConfidence([]);
  assert.equal(empty.confidence, 0.8);
  assert.equal(empty.quorum_agreed, false);
  assert.equal(empty.sources_responded, 0);
  assert.equal(empty.sources_agreed, 0);
});

test("computeQuorumConfidence uses a true even-sample median and a 0.005 gwei floor", () => {
  const gwei = (n) => BigInt(n) * 1_000_000_000n;
  // Even count: median is the arithmetic midpoint, not the upper sample.
  const mid = computeQuorumConfidence([gwei(20), gwei(22)]);
  assert.equal(mid.median_wei, gwei(21));
  assert.equal(mid.quorum_agreed, true);
  // Cheap L2 spread: 0.02 vs 0.06 gwei is a 3x disagreement the old 0.05 gwei
  // floor would have hidden.
  const l2 = computeQuorumConfidence([20_000_000n, 60_000_000n]);
  assert.equal(l2.quorum_agreed, false);
  assert.equal(l2.confidence, 0.85);
  assert.equal(l2.sources_responded, 2);
  assert.equal(l2.sources_agreed, 0);
  assert.equal(l2.median_wei, 40_000_000n);
  // A lone peer never claims agreement.
  const lone = computeQuorumConfidence([gwei(7)]);
  assert.equal(lone.sources_responded, 1);
  assert.equal(lone.sources_agreed, 0);
  assert.equal(lone.confidence, 0.8);
});

test("parseTokenRequest marks cross-chain aggregate supply asks for an honest decline", () => {
  for (const q of [
    "USDC across all chains",
    "total supply of USDT on all chains",
    "multi-chain USDC supply",
    "aggregate supply of WETH",
    "global circulating USDC",
  ]) {
    const parsed = parseTokenRequest(q, null);
    assert.equal(parsed.aggregate, true, q);
  }
  // A plain single-chain ask still parses with no aggregate mark.
  assert.deepEqual(parseTokenRequest("USDC on base", null), { tokenInput: "USDC", chain: "base", chainGiven: true, aggregate: false });
});

test("formatExactDecimal renders exact decimals without truncating dust", () => {
  assert.equal(formatExactDecimal(1n, 18), "0.000000000000000001");
  assert.equal(formatExactDecimal(1000000n, 6), "1");
  assert.equal(formatExactDecimal(0n, 18), "0");
  assert.equal(formatExactDecimal(1500000n, 6), "1.5");
  assert.equal(formatExactDecimal(123456789n, 8), "1.23456789");
  assert.equal(formatExactDecimal(5n, 0), "5");
  assert.equal(formatExactDecimal(-1n, 18), "-0.000000000000000001");
});

test("extractWalletParamsFromQuery never reuses the wallet address as the token", () => {
  const native = extractWalletParamsFromQuery(
    "How much ETH does 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 hold on ethereum?"
  );
  assert.equal(native.address, "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
  assert.equal(native.token, null);
  assert.equal(normalizeGasChain(native.chain), "ethereum");

  const erc20 = extractWalletParamsFromQuery(
    "balance of 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 for token contract 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 on ethereum"
  );
  assert.equal(erc20.address, "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
  assert.equal(erc20.token, "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48");
  assert.equal(normalizeGasChain(erc20.chain), "ethereum");

  const ens = extractWalletParamsFromQuery("How much USDC does vitalik.eth hold on ethereum?");
  assert.equal(ens.address, "vitalik.eth");
  assert.equal(ens.token, "USDC");
});

test("extractWalletParamsFromQuery masks .eth subjects before chain scan and rejects ambiguity", () => {
  // The .eth subject must never leak ".eth" into the chain scan: "on Base"
  // wins and chain is "Base", not "eth".
  const p = extractWalletParamsFromQuery("USDC balance of vitalik.eth on Base");
  assert.deepEqual(p, { address: "vitalik.eth", chain: "base", token: "USDC" });

  // A malformed .eth token is captured INTACT so validateEnsName rejects it
  // with http 400 downstream — never silently trimmed to "bad.eth".
  const bad = extractWalletParamsFromQuery("check malformed..bad.eth on ethereum");
  assert.equal(bad.address, "malformed..bad.eth");
  assert.equal(bad.chain, "ethereum");
  assert.throws(() => validateEnsName(bad.address), (e) => e.http === 400);

  // Two distinct canonical chains in one "on ..." phrase -> http 400.
  assert.throws(
    () =>
      extractWalletParamsFromQuery(
        "balance of 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 on Base and Arbitrum"
      ),
    (e) => {
      assert.equal(e.http, 400);
      assert.match(e.message, /ambiguous conflicting chains/);
      return true;
    }
  );
});

test("validateEnsName accepts well-formed .eth names and rejects malformed input", () => {
  assert.equal(validateEnsName("vitalik.eth"), "vitalik.eth");
  assert.equal(validateEnsName("VITALIK.ETH"), "vitalik.eth");
  assert.equal(validateEnsName("foo.bar.eth"), "foo.bar.eth");
  assert.throws(() => validateEnsName("..eth"), (e) => e.http === 400);
  assert.throws(() => validateEnsName("-bad.eth"), (e) => e.http === 400);
  assert.throws(() => validateEnsName("bad-.eth"), (e) => e.http === 400);
  assert.throws(() => validateEnsName("bad name.eth"), (e) => e.http === 400);
  assert.throws(() => validateEnsName("bad_name.eth"), (e) => e.http === 400);
  assert.throws(() => validateEnsName("notens.com"), (e) => e.http === 400);
  assert.throws(() => validateEnsName(""), (e) => e.http === 400);
});

test("resolveTokenStatic resolves expanded canonical tokens per chain", () => {
  assert.equal(resolveTokenStatic("ether.fi ETH", "ethereum").address, TOKENS.ethereum.EETH);
  assert.equal(resolveTokenStatic("weETH", "ethereum").address, TOKENS.ethereum.WEETH);
  assert.notEqual(TOKENS.ethereum.EETH, TOKENS.ethereum.WEETH);
  assert.equal(resolveTokenStatic("cbETH", "ethereum").address, TOKENS.ethereum.CBETH);
  assert.equal(resolveTokenStatic("rETH", "ethereum").address, TOKENS.ethereum.RETH);
  assert.equal(resolveTokenStatic("sUSDe", "ethereum").address, TOKENS.ethereum.SUSDE);
  assert.equal(resolveTokenStatic("WLD", "ethereum").address, TOKENS.ethereum.WLD);
  assert.equal(resolveTokenStatic("WLD", "optimism").address, TOKENS.optimism.WLD);
  assert.notEqual(TOKENS.ethereum.WLD, TOKENS.optimism.WLD);
  assert.equal(resolveTokenStatic("GMX", "arbitrum").address, TOKENS.arbitrum.GMX);
  assert.equal(resolveTokenStatic("PENDLE", "arbitrum").address, TOKENS.arbitrum.PENDLE);
  assert.equal(resolveTokenStatic("VIRTUAL", "base").address, TOKENS.base.VIRTUAL);
  assert.equal(resolveTokenStatic("DEGEN", "base").address, TOKENS.base.DEGEN);
  assert.equal(resolveTokenStatic("SKY", "ethereum").address, TOKENS.ethereum.SKY);
  assert.equal(resolveTokenStatic("USDS", "ethereum").address, TOKENS.ethereum.USDS);
});

test("parseDecimalsHex accepts only canonical 32-byte words in 0..36", () => {
  assert.equal(parseDecimalsHex("0x" + "0".repeat(62) + "06"), 6);
  assert.equal(parseDecimalsHex("0x" + "0".repeat(62) + "12"), 18);
  assert.equal(parseDecimalsHex("0x" + "0".repeat(62) + "24"), 36);
  assert.equal(parseDecimalsHex("0x" + "0".repeat(62) + "25"), null);
  assert.equal(parseDecimalsHex("0x"), null);
  assert.equal(parseDecimalsHex(null), null);
  assert.equal(parseDecimalsHex(18), null);
  assert.equal(parseDecimalsHex("0x" + "f".repeat(64)), null);
});

test("keccak256Hex and ensNamehash match canonical vectors", () => {
  assert.equal(keccak256Hex(""), "0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
  assert.equal(ensNamehash("vitalik.eth"), "0xee6c4522aab0003e8d14cd40a6af439055fd2577951148c14b6cea9a53475835");
  assert.equal(ensNamehash(""), "0x" + "0".repeat(64));
  assert.equal(ensNamehash("test.eth"), "0xeb4f647bea6caa36333c816d7b46fdcb05f9466ecacc140ea8c66faf15b3d9f1");
  assert.ok(isValidEvmAddress("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"));
  assert.ok(!isValidEvmAddress("vitalik.eth"));
  assert.ok(!isValidEvmAddress("0x1234"));
});

test("extractCleanChainTvls keeps base chains and strips modifiers", () => {
  const clean = extractCleanChainTvls({
    Ethereum: 30_000_000_000,
    Arbitrum: 1_000_000_000,
    Base: 5_000_000_000,
    "Ethereum-borrowed": 7_000_000_000,
    "Ethereum-staking": 9_000_000_000,
    borrowed: 100,
    pool2: 50,
    doublecounted: 10,
    vesting: 5,
    treasury: 1,
    offers: 2,
    liquidstaking: 3,
    "Not A Chain": "NaN-ish",
    Negative: -5,
  });
  assert.deepEqual(Object.keys(clean).sort(), ["Arbitrum", "Base", "Ethereum"]);
  assert.equal(clean.Ethereum, 30_000_000_000);
});

test("parseTvlQuery extracts token address and chain from natural queries", () => {
  assert.deepEqual(parseTvlQuery("Aave", null), { query: "Aave", tokenAddress: null, chain: null });
  assert.deepEqual(parseTvlQuery("Aave on Arbitrum", null), { query: "Aave", tokenAddress: null, chain: "Arbitrum" });
  assert.deepEqual(parseTvlQuery("Aave (Arbitrum)", null), { query: "Aave", tokenAddress: null, chain: "Arbitrum" });
  const tok = parseTvlQuery("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 on base", null);
  assert.equal(tok.tokenAddress, "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913");
  assert.equal(tok.chain, "base");
  assert.deepEqual(parseTvlQuery("Lido", "ethereum"), { query: "Lido", tokenAddress: null, chain: "ethereum" });
});

test("resolveProtocolSlug maps aliases, parent aggregates and exact children", () => {
  const list = [
    { slug: "aave", name: "Aave" },
    { slug: "aave-v3", name: "Aave V3", parentProtocol: "parent#aave" },
    { slug: "uniswap", name: "Uniswap" },
    { slug: "uniswap-v3", name: "Uniswap V3", parentProtocol: "parent#uniswap" },
    { slug: "curve-finance", name: "Curve Finance" },
    { slug: "curve-dex", name: "Curve DEX", parentProtocol: "parent#curve-finance" },
    { slug: "compound-finance", name: "Compound Finance" },
    { slug: "compound-v3", name: "Compound V3", parentProtocol: "parent#compound-finance" },
    { slug: "eigencloud", name: "EigenCloud" },
    { slug: "eigencloud-restaking", name: "EigenCloud Restaking", parentProtocol: "parent#eigencloud" },
    { slug: "eigenlayer", name: "EigenLayer" },
    { slug: "maker", name: "Maker" },
    { slug: "sky", name: "Sky", parentProtocol: "parent#maker" },
    { slug: "sky-lending", name: "Sky Lending", parentProtocol: "parent#maker", previousNames: ["MakerDAO"] },
    { slug: "sushi", name: "SushiSwap" },
    { slug: "sushi-amm", name: "SushiSwap AMM", parentProtocol: "parent#sushi" },
    { slug: "ether-fi", name: "Ether.fi" },
    { slug: "ether-fi-borrow", name: "Ether.fi Borrow", parentProtocol: "parent#ether-fi" },
    { slug: "rocket-pool", name: "Rocket Pool" },
    { slug: "yearn", name: "Yearn" },
    { slug: "yearn-v2", name: "Yearn V2", parentProtocol: "parent#yearn" },
    { slug: "yearn-finance", name: "Yearn Finance", parentProtocol: "parent#yearn" },
  ];
  const cases = [
    ["Curve", "curve-finance", true],
    ["Compound", "compound-finance", true],
    ["EigenLayer", "eigencloud", true],
    ["MakerDAO", "sky-lending", false],
    ["Maker", "sky-lending", false],
    ["Sky", "sky", true],
    ["SushiSwap", "sushi", true],
    ["EtherFi", "ether.fi", true],
    ["ether.fi", "ether.fi", true],
    ["Ether-Fi", "ether.fi", true],
    ["Aave", "aave", true],
    ["Uniswap", "uniswap", true],
    ["Yearn", "yearn", true],
    ["Aave V3", "aave-v3", false],
    ["Uniswap V3", "uniswap-v3", false],
    ["Curve DEX", "curve-dex", false],
    ["Rocket Pool", "rocket-pool", false],
    ["Yearn Finance", "yearn-finance", false],
  ];
  for (const [q, slug, isParent] of cases) {
    const r = resolveProtocolSlug(q, list);
    assert.equal(r.targetSlug, slug, `${q} resolved to ${r.targetSlug}`);
    assert.equal(r.isParentProtocol, isParent, `${q} isParentProtocol`);
  }
  assert.throws(() => resolveProtocolSlug("NotARealProtocol", list), /unknown DeFi protocol or chain/);
});

test("miners/plumbline-chain.yaml declares all 5 intents, endpoints, and intent_mapping", () => {
  const y = readFileSync(new URL("../miners/plumbline-chain.yaml", import.meta.url), "utf8");
  for (const needle of [
    "slug: plumbline-chain",
    "VALIDATOR_PERFORMANCE_VERIFY_GENERAL",
    "GAS_PRICE_GENERAL",
    "TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL",
    "WALLET_BALANCE_CHECK_GENERAL",
    "TVL_LOOKUP_GENERAL",
    "external_path: /v1/wallet-balance",
    "external_path: /v1/tvl",
    "endpoint: /wallet-balance",
    "endpoint: /tvl",
    "name: address",
    "name: protocol",
    "unit: whole token units",
    "unit: USD",
    "protocol_or_chain:",
    "tvl_usd:",
    "chain_tvl_usd:",
    "status_path: signal_status",
  ]) {
    assert.ok(y.includes(needle), `YAML missing expected entry: ${needle}`);
  }
});

test("miners/plumbline-chain.yaml keeps Telegraph code-mapping fields clean", () => {
  const y = readFileSync(new URL("../miners/plumbline-chain.yaml", import.meta.url), "utf8");
  // validator_index must be a decimal-integer STRING so Telegraph maps it in code.
  const viBlock = y.slice(y.indexOf("name: validator_index"), y.indexOf("name: validator_index") + 400);
  assert.ok(/name: validator_index\s*\n\s*type: string/.test(viBlock), "validator_index must be type: string");
  // TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL input must be a bare `from: token` — no `how:`.
  const tokenBlock = y.slice(
    y.indexOf("TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL:"),
    y.indexOf("WALLET_BALANCE_CHECK_GENERAL:")
  );
  assert.ok(tokenBlock.includes("from: token"), "token intent input missing from: token");
  assert.ok(!/^\s*how:/m.test(tokenBlock), "token intent input must not declare how:");
  // Holder counts are not a declared capability — the description must not claim them.
  assert.ok(!/holder/i.test(y), "descriptor must not mention holder counts");
});

test("server.mjs records safe error codes and excludes /health from stats", () => {
  const src = readFileSync(new URL("../src/server.mjs", import.meta.url), "utf8");
  const m = src.match(/recent_errors\.push\(\{[^}]*\}\)/);
  assert.ok(m, "recent_errors.push not found");
  assert.ok(!m[0].includes("query"), `recent_errors records caller query: ${m[0]}`);
  assert.ok(m[0].includes("error_code"), `recent_errors must store error_code: ${m[0]}`);
  assert.ok(!/error:/.test(m[0]), `recent_errors must not store free-text error: ${m[0]}`);
  const rs = src.match(/function recordStat\([^)]*\) \{[\s\S]*?\n\}/);
  assert.ok(rs, "recordStat not found");
  assert.ok(rs[0].includes('"/health"'), "recordStat must exclude /health");
  assert.ok(src.includes('version: "0.3.11"'));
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

test("/v1/token-supply honestly declines cross-chain aggregate via ?query= exactly like ?token=", async () => {
  const port = 18777;
  const root = fileURLToPath(new URL("..", import.meta.url));
  const child = spawn(process.execPath, ["src/server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: "ignore",
  });
  try {
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/health`);
        if (r.ok) up = true;
      } catch { /* not up yet */ }
      if (!up) await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(up, "plumb server did not start for token-supply guard test");

    const viaQuery = await (
      await fetch(`http://127.0.0.1:${port}/v1/token-supply?query=USDC+across+all+chains`)
    ).json();
    const viaToken = await (
      await fetch(`http://127.0.0.1:${port}/v1/token-supply?token=USDC+across+all+chains`)
    ).json();
    assert.equal(viaQuery.signal_status, "ok");
    assert.equal(viaToken.signal_status, "ok");
    assert.equal(viaQuery.status, "not_served");
    assert.equal(viaQuery.total_supply, null);
    assert.match(viaQuery.answer, /aggregate/i);
    // The raw-query path must produce the identical decline as the token param.
    assert.equal(viaQuery.answer, viaToken.answer);
  } finally {
    child.kill("SIGTERM");
  }
});

test("tokenPoolTvl judges emptiness in the requested scope, not globally", async () => {
  const addr = "0x" + "ab".repeat(20);
  const addr2 = "0x" + "cd".repeat(20);
  const realFetch = globalThis.fetch;
  const jsonRes = (obj) =>
    new Response(JSON.stringify(obj), { status: 200, headers: { "content-type": "application/json" } });
  try {
    // Pools exist on Solana only; a scoped "ethereum" ask must report
    // chain_no_pools_found / 0.6 — never verified / 0.95.
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("api.dexscreener.com")) {
        return jsonRes({
          pairs: [{ chainId: "solana", pairAddress: "So1PairAddr", liquidity: { usd: "123.45" }, dexId: "raydium" }],
        });
      }
      if (u.includes("api.geckoterminal.com")) return jsonRes({ data: [] });
      return realFetch(url);
    };
    const scoped = await tvlLookup(addr, "ethereum");
    assert.equal(scoped.verdict, "chain_no_pools_found");
    assert.equal(scoped.confidence, 0.6);
    assert.equal(scoped.pool_count, 0);
    // B-04: empty scope is never a scored zero — tvl fields stay null while
    // verdict/confidence carry the honest signal.
    assert.equal(scoped.tvl_usd, null);
    assert.equal(scoped.chain_tvl_usd, null);
    assert.equal(scoped.global_tvl_usd, 123.45);
    assert.match(scoped.answer, /0 DEX pools found/);

    // Unscoped ask with zero pools anywhere keeps no_pools_found / 0.6.
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("api.dexscreener.com")) return jsonRes({ pairs: [] });
      return realFetch(url);
    };
    const glob = await tvlLookup(addr2, null);
    assert.equal(glob.verdict, "no_pools_found");
    assert.equal(glob.confidence, 0.6);
    assert.equal(glob.pool_count, 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});


// ---------------------------------------------------------------------------
// Round-3 audit regressions: H-02 deadlines, H-03 scopes, H-04 dust/pins,
// M-03 gas precision, M-04 validator validation.
// ---------------------------------------------------------------------------

test("H-03: conflicting colon scope vs chain param is rejected, never silently picked", () => {
  assert.throws(() => parseTokenRequest("base:USDC", "ethereum"), (e) => {
    assert.equal(e.http, 400);
    assert.match(e.message, /conflicting|ambiguous/i);
    return true;
  });
  // agreement is fine
  const ok = parseTokenRequest("base:USDC", "base");
  assert.equal(ok.chain, "base");
  assert.equal(ok.tokenInput, "USDC");
});

test("H-03: malformed address-like tokens rejected before extraction", () => {
  for (const bad of ["0x" + "ab".repeat(20) + "ff", "0x" + "ab".repeat(19)]) {
    assert.throws(() => parseTokenRequest(bad, "ethereum"), (e) => {
      assert.equal(e.http, 400);
      assert.match(e.message, /malformed/);
      return true;
    }, `expected 400 for ${bad}`);
    assert.throws(() => extractWalletParamsFromQuery(`balance of ${bad} on ethereum`), (e) => {
      assert.equal(e.http, 400);
      return true;
    });
  }
});

// Offline ERC-20 RPC mock: blockNumber pin + totalSupply/decimals/symbol reads.
function stubErc20Rpc(t, { supply = 1000n * 10n ** 6n, decimals = 6, symbolHex = null } = {}) {
  const realFetch = globalThis.fetch;
  const word = (n) => "0x" + n.toString(16).padStart(64, "0");
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init?.body || "{}");
    const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
    if (body.method === "eth_blockNumber") return mk("0x100");
    if (body.method === "eth_call") {
      const data = body.params?.[0]?.data || "";
      if (data.startsWith("0x18160ddd")) return mk(word(supply));
      if (data.startsWith("0x313ce567")) return mk(word(BigInt(decimals)));
      if (data.startsWith("0x95d89b41")) return mk(symbolHex || "0x");
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
}

test("0.3.5: unscoped symbols default to ethereum / canonical home chain with disclosure", async (t) => {
  stubErc20Rpc(t);
  const homes = Object.keys(TOKENS).filter((c) => TOKENS[c]?.USDC);
  assert.ok(homes.length > 1, "USDC fixture expectation: multichain");
  const out = await tokenSupply("USDC", null);
  assert.equal(out.chain, "ethereum");
  assert.equal(out.chain_inferred, true);
  assert.match(out.chain_basis, /no chain named/);
  assert.match(out.answer, /no chain named/);
  // UNI/UNI-like registry symbols default to ethereum as well.
  const uni = await tokenSupply("UNI", null);
  assert.equal(uni.chain, "ethereum");
  assert.equal(uni.token.toLowerCase(), "0x1f9840a85d5af5bf1d1762f925bdaddc4201f984");
  // AERO's canonical home is base — a static-registry home beats other chains.
  const aero = await tokenSupply("AERO", null);
  assert.equal(aero.chain, "base");
  assert.equal(aero.chain_inferred, true);
  // Explicit scope always wins over the default.
  const scoped = await tokenSupply("USDC on base", null);
  assert.equal(scoped.chain, "base");
  assert.equal(scoped.chain_inferred, false);
});

test("H-03: ARB as asset vs 'on ARB' as scope; multiple distinct assets rejected", () => {
  // 'on ARB' is a scope mention (ARB is an arbitrum alias), not the asset.
  const scoped = extractWalletParamsFromQuery("balance of 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 on ARB");
  assert.equal(scoped.chain, "arbitrum");
  assert.equal(scoped.token, null);
  // bare ARB with no scope reads as the asset, never a chain.
  const bare = extractWalletParamsFromQuery("ARB balance of 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
  assert.equal(bare.token, "ARB");
  assert.equal(bare.chain, null);
  assert.throws(() => extractWalletParamsFromQuery("USDT USDC balance of 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045 on ethereum"), (e) => {
    assert.equal(e.http, 400);
    assert.match(e.message, /ambiguous assets/);
    return true;
  });
});

test("H-03: repeated explicit scopes must agree; agreeing duplicates are fine", () => {
  const ok = extractWalletParamsFromQuery("balance of vitalik.eth on base in base");
  assert.equal(ok.chain, "base");
  assert.throws(() => extractWalletParamsFromQuery("balance of vitalik.eth on base in polygon"), (e) => {
    assert.equal(e.http, 400);
    return true;
  });
});

test("H-04: positive dust is never displayed as zero; uint256/decimals guards", async () => {
  const fiveWei = scaleTokenUnits(5n, 18, 6);
  assert.notEqual(Number(fiveWei.str), 0);
  assert.match(fiveWei.str, /0\.0{17}5/);
  assert.ok(fiveWei.num > 0);
  // normal amounts stay compact
  assert.equal(scaleTokenUnits(1234567890000000000n, 18, 6).str, "1.234567");
  // uint256 overflow rejected
  assert.throws(() => scaleTokenUnits((1n << 256n), 18), /uint256/);
  // invalid decimals rejected
  assert.throws(() => scaleTokenUnits(1n, 99), /decimals/);
  // zero decimals exact
  assert.equal(scaleTokenUnits(7n, 0).str, "7");
});

test("M-04: validator id normalization enforces schema bound after numeric normalization", () => {
  assert.equal(normVid("1000000000"), "1000000000"); // upper bound passes
  assert.equal(normVid("1000000001"), null); // next integer fails before lookup
  assert.equal(normVid("1.731581e+06"), "1731581"); // scientific notation normalized
  assert.equal(normVid("1731581"), "1731581");
  const pk = "0x" + "ab".repeat(48);
  assert.equal(normVid(pk), pk); // pubkey preserved
  assert.equal(normVid("not-a-validator"), null);
  assert.equal(normVid("9".repeat(30)), null); // arbitrary digit strings rejected
});

test("M-04: beacon response validation rejects mismatched/invalid records", async () => {
  const realFetch = globalThis.fetch;
  const jsonRes = (obj) => new Response(JSON.stringify(obj), { status: 200, headers: { "content-type": "application/json" } });
  try {
    // index mismatch
    globalThis.fetch = async () => jsonRes({ data: { index: "999", balance: "32000000000", status: "active_ongoing", validator: { pubkey: "0x" + "ab".repeat(48), effective_balance: "32000000000", slashed: false, withdrawal_credentials: "0x0100000000000000000000000000000000000000000000000000000000000000" } } });
    await assert.rejects(() => validatorPerformance("206"), (e) => {
      assert.equal(e.http, 502);
      assert.match(e.message, /does not match/);
      return true;
    });
    // valid record passes
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("headers/head")) return jsonRes({ data: { header: { message: { slot: "13000000" } } } });
      return jsonRes({ data: { index: "206", balance: "32000000000", status: "active_ongoing", validator: { pubkey: "0x" + "ab".repeat(48), effective_balance: "32000000000", slashed: false, withdrawal_credentials: "0x0100000000000000000000000000000000000000000000000000000000000000" } } });
    };
    const out = await validatorPerformance("206");
    assert.equal(out.validator_index, 206);
    assert.equal(out.head_slot_approximate, true);
    assert.equal(out.effective_balance, 32000000000);
    // invalid slashed/status shape
    globalThis.fetch = async () => jsonRes({ data: { index: "206", balance: "32000000000", status: "active_ongoing", validator: { effective_balance: "32000000000" } } });
    await assert.rejects(() => validatorPerformance("206"), (e) => {
      assert.equal(e.http, 502);
      return true;
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("M-03: tiny gas prices never round down to free; exact wei derivation", async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      if (u.includes("coinbase")) return new Response(JSON.stringify({ data: { amount: "3000" } }), { status: 200 });
      const body = JSON.parse(init?.body || "{}");
      const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
      if (body.method === "eth_gasPrice") return mk("0x64"); // 100 wei
      if (body.method === "eth_getBlockByNumber") return mk({ number: "0x100", hash: "0xabc", baseFeePerGas: "0x64" });
      if (body.method === "eth_feeHistory") return mk({ baseFeePerGas: ["0x64"], reward: [["0x64"]] });
      return new Response("nf", { status: 404 });
    };
    const out = await gasPrice("base");
    assert.ok(out.gas_price_gwei > 0, `100 wei must be positive, got ${out.gas_price_gwei}`);
    assert.equal(out.gas_price_wei, "100");
    assert.ok(out.transfer_fee_native > 0, "transfer cost never rounds a positive price to zero");
    // 0.3.10: the answer leads with the scored gwei value at a block/time.
    assert.match(out.answer, /^Gas price on Base is 1e-7 gwei at block 256 \(\d{4}-\d\d-\d\dT/);
    assert.match(out.answer, /Base fee 1e-7 gwei; priority tip 1e-7 gwei/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("H-02: rpc abort covers slow body reads; shared request deadline bounds everything", async () => {
  const realFetch = globalThis.fetch;
  try {
    // a body that takes 300ms to read, request budget 150ms -> DeadlineError
    globalThis.fetch = async (url, init) => {
      const slow = new ReadableStream({
        start(c) {
          const chunk = new TextEncoder().encode(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x1" }));
          const timer = setTimeout(() => { c.enqueue(chunk); c.close(); }, 300);
          init?.signal?.addEventListener("abort", () => {
            clearTimeout(timer);
            c.error(new Error("aborted"));
          });
        },
      });
      return new Response(slow, { status: 200 });
    };
    const t0 = Date.now();
    await assert.rejects(
      () => requestContext(Date.now() + 150, () => rpcCall(["http://x"], "eth_blockNumber", [], { timeoutMs: 5000 })),
      (e) => e instanceof Error
    );
    const elapsed = Date.now() - t0;
    assert.ok(elapsed < 250, `deadline must bound the body read at ~150ms; took ${elapsed}ms`);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("H-03/M-01: server rejects conflicting duplicate query keys and unsupported methods", async () => {
  const { spawn } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const port = 20000 + Math.floor(Math.random() * 20000);
  const proc = spawn(process.execPath, ["src/server.mjs"], {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: ["ignore", "ignore", "pipe"],
  });
  const base = `http://127.0.0.1:${port}`;
  let up = false;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${base}/health`);
      if (r.ok) { up = true; break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(up, "plumb server did not start");
  try {
    const dup = await (await fetch(`${base}/v1/gas-price?chain=ethereum&chain=base`)).json();
    assert.equal(dup.signal_status, "error");
    assert.match(dup.error, /conflicting duplicate/);
    const put = await fetch(`${base}/v1/gas-price?chain=ethereum`, { method: "PUT" });
    assert.equal(put.status, 405);
    const del = await fetch(`${base}/v1/token-supply?token=USDC`, { method: "DELETE" });
    assert.equal(del.status, 405);
    const patch = await fetch(`${base}/v1/gas-price?chain=ethereum`, { method: "PATCH", body: "{}" });
    assert.equal(patch.status, 405);
    // POST is a supported method on this service — it must NOT be 405.
    const post = await fetch(`${base}/health`, { method: "POST", body: "{}" });
    assert.notEqual(post.status, 405);
  } finally {
    proc.kill("SIGKILL");
    await new Promise((r) => { proc.on("exit", r); setTimeout(r, 1500); });
  }
});

// ---------------------------------------------------------------------------
// Round-4 consolidation regressions: cross-alias conflicts, strict numeric
// shapes, TVL unavailability, wallet pin fallback, malformed suffixes.
// ---------------------------------------------------------------------------

test("H-03 cross-alias conflicts reject before any RPC: chain/network, token aliases, query aliases", async () => {
  const port = 21000 + Math.floor(Math.random() * 9000);
  const root = fileURLToPath(new URL("..", import.meta.url));
  const child = spawn(process.execPath, ["src/server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: "ignore",
  });
  try {
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try { const r = await fetch(`http://127.0.0.1:${port}/health`); if (r.ok) up = true; } catch {}
      if (!up) await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(up, "server did not start");
    const base = `http://127.0.0.1:${port}`;
    const err = async (u) => (await (await fetch(u)).json());
    // chain vs network disagreement
    assert.match((await err(`${base}/v1/gas-price?chain=ethereum&network=base`)).error || "", /conflicting/i);
    // agreeing aliases pass validation: chain=ethereum + network=eth canonicalize
    // identically, so the failure must be the missing token, never a conflict
    const agree = await err(`${base}/v1/token-supply?chain=ethereum&network=eth`);
    assert.doesNotMatch(agree.error || "", /conflicting/i);
    assert.match(agree.error || "", /missing required parameter: token/);
    // two distinct tokens in one query are a conflict, never first-wins
    assert.match((await err(`${base}/v1/token-supply?query=${encodeURIComponent("USDC and USDT on ethereum")}`)).error || "", /conflicting/i);
    // token vs contract disagreement
    assert.match((await err(`${base}/v1/token-supply?token=USDC&contract=0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48&chain=ethereum`)).error || "", /conflicting/i);
    // structured chain vs query-extracted chain disagreement
    assert.match((await err(`${base}/v1/token-supply?token=USDC&chain=ethereum&query=${encodeURIComponent("USDC on base")}`)).error || "", /conflicting/i);
    // query/question conflicting aliases
    assert.match((await err(`${base}/v1/gas-price?query=gas+on+ethereum&question=gas+on+base`)).error || "", /conflicting/i);
    // malformed 0x + 40hex + nonhex suffix rejected even with structured fields
    const bad = "0x" + "ab".repeat(20) + "zz";
    assert.match((await err(`${base}/v1/token-supply?token=USDC&chain=ethereum&query=${encodeURIComponent("supply of " + bad)}`)).error || "", /malformed/i);
    // wallet: structured vs extracted mismatch
    assert.match((await err(`${base}/v1/wallet-balance?chain=ethereum&query=${encodeURIComponent("balance of vitalik.eth on base")}`)).error || "", /conflicting/i);
  } finally {
    child.kill("SIGKILL");
    await new Promise((r) => { child.on("exit", r); setTimeout(r, 1200); });
  }
});

test("H-04 wallet native fallback: pin failure at 0x123 -> latest read, block_number null, attempted 291", async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      const body = JSON.parse(init?.body || "{}");
      const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
      if (body.method === "eth_blockNumber") return mk("0x123"); // 291
      if (body.method === "eth_getBalance") {
        const tag = body.params?.[1];
        if (tag === "0x123") return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: "missing trie node" } }), { status: 200 });
        if (tag === "latest") return mk("0x5"); // 5 wei
      }
      if (body.method === "eth_chainId") return mk("0x1");
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32601, message: "nf" } }), { status: 200 });
    };
    const { walletBalance } = await import("../src/wallet.mjs");
    const out = await walletBalance("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "ethereum", null);
    assert.equal(out.block_number, null);
    assert.equal(out.attempted_block_number, 291);
    assert.equal(out.block_pinned, false);
    assert.equal(out.balance_raw, "5");
    assert.ok(out.balance > 0, "5 wei is never displayed as zero");
    // 0.3.10: native answer states the exact wei and the read method
    assert.match(out.answer, /on ethereum holds .* ETH \(5 wei\).*read via direct JSON-RPC eth_getBalance/);
    assert.doesNotMatch(out.answer, /^Balance of/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("beacon normalizeValidatorId: null/blank/fraction/hex refused", async () => {
  const { normalizeValidatorId: nv } = await import("../src/beacon.mjs");
  assert.equal(nv(null), null);
  assert.equal(nv(""), null);
  assert.equal(nv("   "), null);
  assert.equal(nv("206.5"), null);
  assert.equal(nv("0x123"), null);
  assert.equal(nv("206"), "206");
});

test("tvl chainTvl: missing/invalid TVL is unavailable, explicit zero preserved", async () => {
  const { tvlLookup } = await import("../src/tvl.mjs");
  const realFetch = globalThis.fetch;
  try {
    const { resetTvlCache } = await import("../src/tvl.mjs");
    // {} protocol detail / missing tvl -> unavailable
    globalThis.fetch = async () => new Response(JSON.stringify([{ name: "Ethereum", tvl: null }]), { status: 200 });
    await assert.rejects(() => tvlLookup("ethereum", null), (e) => {
      assert.equal(e.http, 502);
      assert.equal(e.status, "unavailable");
      return true;
    });
    // explicit zero is a genuine zero, not an error
    resetTvlCache();
    globalThis.fetch = async () => new Response(JSON.stringify([{ name: "Ethereum", tvl: 0 }]), { status: 200 });
    const zero = await tvlLookup("ethereum", null);
    assert.equal(zero.tvl_usd, 0);
    assert.equal(zero.verdict, "verified");
    // valid positive passes
    resetTvlCache();
    globalThis.fetch = async () => new Response(JSON.stringify([{ name: "Ethereum", tvl: 123.45 }]), { status: 200 });
    const ok = await tvlLookup("ethereum", null);
    assert.equal(ok.tvl_usd, 123.45);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("tvl protocol detail: empty object -> unavailable; scoped non-listed chain -> null + chain_not_listed", async () => {
  const { tvlLookup, resetTvlCache } = await import("../src/tvl.mjs");
  const realFetch = globalThis.fetch;
  try {
    // /protocols lists Aave; empty detail object carries no valid global tail
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("/protocols")) return new Response(JSON.stringify([{ name: "Aave", slug: "aave" }]), { status: 200 });
      if (u.includes("/protocol/aave")) return new Response(JSON.stringify({}), { status: 200 });
      return new Response("nf", { status: 404 });
    };
    await assert.rejects(() => tvlLookup("aave", null), (e) => {
      assert.equal(e.http, 502);
      return true;
    });
    // valid detail, but scoped to a chain the protocol is not listed on
    resetTvlCache();
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("/protocols")) return new Response(JSON.stringify([{ name: "Aave", slug: "aave" }]), { status: 200 });
      if (u.includes("/protocol/aave")) {
        return new Response(JSON.stringify({ tvl: [{ totalLiquidityUSD: 10 }], currentChainTvls: { Ethereum: 10 } }), { status: 200 });
      }
      return new Response("nf", { status: 404 });
    };
    const out = await tvlLookup("aave", "arbitrum");
    assert.equal(out.tvl_usd, null);
    assert.equal(out.verdict, "not_served"); // 0.3.8: chain_not_listed is an honest decline
    assert.equal(out.decline_reason, "chain_not_listed");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("tvl chainTvl: exact chain name wins over a shared gecko alias", async () => {
  const { tvlLookup, resetTvlCache } = await import("../src/tvl.mjs");
  const realFetch = globalThis.fetch;
  resetTvlCache();
  try {
    globalThis.fetch = async (url) => {
      if (String(url).endsWith("api.llama.fi/v2/chains")) {
        return new Response(JSON.stringify([
          { name: "Somnia", gecko_id: "somnia", chainId: 5031, tvl: 1_095_928.243602139 },
          { name: "Somnia Tokyo", gecko_id: "somnia", chainId: 50321, tvl: 2_711_695.2689844724 },
        ]), { status: 200 });
      }
      return new Response("nf", { status: 404 });
    };
    const out = await tvlLookup("Somnia", null);
    assert.equal(out.protocol_or_chain, "Somnia");
    assert.equal(out.tvl_usd, 1095928.24);
  } finally {
    globalThis.fetch = realFetch;
    resetTvlCache();
  }
});

test("tvl chainTvl: zero exact-name row falls back to a positive gecko alias", async () => {
  const { tvlLookup, resetTvlCache } = await import("../src/tvl.mjs");
  const realFetch = globalThis.fetch;
  resetTvlCache();
  try {
    globalThis.fetch = async (url) => {
      if (String(url).endsWith("api.llama.fi/v2/chains")) {
        return new Response(JSON.stringify([
          { name: "Foo", gecko_id: "foo", tvl: 0 },
          { name: "Foo Mainnet", gecko_id: "foo", tvl: 123.45 },
        ]), { status: 200 });
      }
      return new Response("nf", { status: 404 });
    };
    const out = await tvlLookup("Foo", null);
    assert.equal(out.protocol_or_chain, "Foo Mainnet");
    assert.equal(out.tvl_usd, 123.45);
  } finally {
    globalThis.fetch = realFetch;
    resetTvlCache();
  }
});

test("tvl: a protocol name ending in DeFi is tried before the suffix strip", async () => {
  const { tvlLookup, resetTvlCache } = await import("../src/tvl.mjs");
  const realFetch = globalThis.fetch;
  resetTvlCache();
  try {
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.endsWith("api.llama.fi/v2/chains")) {
        return new Response(JSON.stringify([{ name: "Bourbon", tvl: 0 }]), { status: 200 });
      }
      if (u.includes("lite/protocols2")) return new Response(JSON.stringify({ parentProtocols: [] }), { status: 200 });
      if (u.endsWith("api.llama.fi/protocols")) {
        return new Response(JSON.stringify([
          { name: "Bourbon Defi", slug: "bourbon-defi", tvl: 100 },
          { name: "Bourbon", slug: "bourbon", tvl: 999 },
        ]), { status: 200 });
      }
      if (u.includes("api.llama.fi/protocol/bourbon-defi")) {
        return new Response(JSON.stringify({
          name: "Bourbon Defi",
          tvl: [{ totalLiquidityUSD: 100 }],
          currentChainTvls: { Ethereum: 100 },
        }), { status: 200 });
      }
      if (u.includes("api.llama.fi/tvl/bourbon-defi")) return new Response("100", { status: 200 });
      if (u.includes("api.llama.fi/protocol/bourbon")) {
        return new Response(JSON.stringify({
          name: "Bourbon",
          tvl: [{ totalLiquidityUSD: 999 }],
          currentChainTvls: { Ethereum: 999 },
        }), { status: 200 });
      }
      if (u.includes("api.llama.fi/tvl/bourbon")) return new Response("999", { status: 200 });
      return new Response("nf", { status: 404 });
    };
    const out = await tvlLookup("Bourbon Defi", null);
    assert.equal(out.slug, "bourbon-defi");
    assert.equal(out.tvl_usd, 100);
  } finally {
    globalThis.fetch = realFetch;
    resetTvlCache();
  }
});

test("tvl: trailing DeFi names the chain, not a same-named DEX protocol", async () => {
  const { tvlLookup, resetTvlCache } = await import("../src/tvl.mjs");
  const realFetch = globalThis.fetch;
  resetTvlCache();
  try {
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.endsWith("api.llama.fi/v2/chains")) {
        return new Response(JSON.stringify([{ name: "Stellar", tvl: 180_538_052.70336714 }]), { status: 200 });
      }
      if (u.includes("lite/protocols2")) {
        return new Response(JSON.stringify({ parentProtocols: [{ id: "parent#stellar", name: "Stellar" }] }), { status: 200 });
      }
      if (u.endsWith("api.llama.fi/protocols")) {
        return new Response(JSON.stringify([{ name: "Stellar DEX", slug: "stellar-dex", tvl: 10_452_178.86 }]), { status: 200 });
      }
      if (u.includes("api.llama.fi/protocol/stellar-dex")) {
        return new Response(JSON.stringify({ name: "Stellar DEX", tvl: [{ totalLiquidityUSD: 10_452_178.86 }], currentChainTvls: { Stellar: 10_452_178.86 } }), { status: 200 });
      }
      if (u.includes("api.llama.fi/tvl/stellar-dex")) return new Response("10452178.86", { status: 200 });
      return new Response("nf", { status: 404 });
    };
    const out = await tvlLookup("Stellar DeFi", null);
    assert.equal(out.protocol_or_chain, "Stellar");
    assert.equal(out.tvl_usd, 180538052.7);
    assert.match(out.answer, /Stellar has a total value locked/);
  } finally {
    globalThis.fetch = realFetch;
    resetTvlCache();
  }
});

test("tvl: category parenthetical does not hide an exact DefiLlama protocol", async () => {
  const { tvlLookup, resetTvlCache } = await import("../src/tvl.mjs");
  const realFetch = globalThis.fetch;
  resetTvlCache();
  try {
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.endsWith("api.llama.fi/v2/chains")) return new Response(JSON.stringify([]), { status: 200 });
      if (u.includes("lite/protocols2")) return new Response(JSON.stringify({ parentProtocols: [] }), { status: 200 });
      if (u.endsWith("api.llama.fi/protocols")) {
        return new Response(JSON.stringify([{ name: "Binance staked ETH", slug: "binance-staked-eth", tvl: 6_132_506_889.76 }]), { status: 200 });
      }
      if (u.includes("api.llama.fi/protocol/binance-staked-eth")) {
        return new Response(JSON.stringify({
          name: "Binance staked ETH",
          tvl: [{ totalLiquidityUSD: 6_132_506_889.76 }],
          currentChainTvls: { Ethereum: 6_132_506_889.76 },
        }), { status: 200 });
      }
      if (u.includes("api.llama.fi/tvl/binance-staked-eth")) return new Response("6132506889.76", { status: 200 });
      return new Response("nf", { status: 404 });
    };
    const out = await tvlLookup("Binance staked ETH (Liquid Staking)", null);
    assert.equal(out.slug, "binance-staked-eth");
    assert.equal(out.tvl_usd, 6132506889.76);
  } finally {
    globalThis.fetch = realFetch;
    resetTvlCache();
  }
});

test("gas missing priority fee: null in fields, never zero", async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      if (u.includes("coinbase")) return new Response("not found", { status: 404 });
      const body = JSON.parse(init?.body || "{}");
      const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
      if (body.method === "eth_gasPrice") return mk("0x64");
      if (body.method === "eth_getBlockByNumber") return mk({ number: "0x100", hash: "0xabc", baseFeePerGas: "0x64" });
      if (body.method === "eth_feeHistory") return mk({ baseFeePerGas: ["0x64"], reward: [[]] }); // no priority samples
      return new Response("nf", { status: 404 });
    };
    const out = await gasPrice("base");
    assert.equal(out.priority_fee_gwei, null);
    assert.equal(out.max_fee_gwei, null);
    assert.match(out.reason + out.answer, /priority/i);
  } finally {
    globalThis.fetch = realFetch;
  }
});

// ---------------------------------------------------------------------------
// 0.3.5 — three outcomes: answered / honest decline / error
// ---------------------------------------------------------------------------

test("0.3.5: dynamic resolution picks the largest market-cap candidate and refuses zero-evidence copycats", async (t) => {
  const realFetch = globalThis.fetch;
  const items = (list) => new Response(JSON.stringify({ items: list }), { status: 200 });
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("eth.blockscout") && u.includes("q=SAFE")) {
      return items([
        { address_hash: "0xREAL", symbol: "SAFE", name: "Safe", holders_count: "12280", circulating_market_cap: "45284329", type: "ERC-20" },
        { address_hash: "0xDUST", symbol: "SAFE", name: "yieldfarming.insure", holders_count: "2653", circulating_market_cap: null, type: "ERC-20" },
      ]);
    }
    if (u.includes("blockscout") && u.includes("q=SAFE")) return items([]);
    if (u.includes("geckoterminal")) return new Response(JSON.stringify({ data: [] }), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const hit = await resolveTokenAcrossChains("SAFE");
  assert.equal(hit.address, "0xREAL");
  assert.equal(hit.chain, "ethereum");
  assert.match(hit.chainBasis, /no chain named/);

  // Zero-evidence copycat clusters never win: <50 holders and no real mcap.
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("blockscout")) {
      return items([
        { address_hash: "0xFAKE", symbol: "KAU", name: "Kinesis Gold", holders_count: "16", circulating_market_cap: "311439367", type: "ERC-20" },
      ]);
    }
    if (u.includes("geckoterminal")) return new Response(JSON.stringify({ data: [] }), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  const none = await resolveTokenAcrossChains("Kinesis Gold");
  assert.equal(none, null, "a 16-holder paper-mcap copycat cluster must not resolve");
});

test("0.3.5: unknown token resolves to an honest decline with total_supply null", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("blockscout")) return new Response(JSON.stringify({ items: [] }), { status: 200 });
    if (u.includes("geckoterminal")) return new Response(JSON.stringify({ data: [] }), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await tokenSupply("Zzyzx NotAToken", null);
  assert.equal(out.status, "not_served");
  assert.equal(out.verdict, "not_served");
  assert.equal(out.confidence, 0);
  assert.equal(out.total_supply, null);
  assert.match(out.answer, /could not be verified/);
  // aggregate asks decline too
  const agg = await tokenSupply("USDC across all chains", null);
  assert.equal(agg.status, "not_served");
  assert.equal(agg.total_supply, null);
  assert.match(agg.answer, /aggregate/i);
});

test("0.3.5: solana native balance parses slot context and lamports exactly", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init?.body || "{}");
    const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
    if (body.method === "getBalance") return mk({ context: { slot: 123456 }, value: 40699364 });
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await solanaNativeBalance("vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg");
  assert.equal(out.chain, "solana");
  assert.equal(out.token_symbol, "SOL");
  assert.equal(out.balance_exact, "0.040699364");
  assert.equal(out.block_pinned, false);
  assert.equal(out.slot, 123456);
});

test("0.3.5: solana SPL balances sum every token account of the mint", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init?.body || "{}");
    const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
    if (body.method === "getTokenAccountsByOwner") {
      assert.equal(body.params[1].mint, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
      return mk({
        context: { slot: 99 },
        value: [
          { account: { data: { parsed: { info: { tokenAmount: { amount: "1000000", decimals: 6 } } } } } },
          { account: { data: { parsed: { info: { tokenAmount: { amount: "250000", decimals: 6 } } } } } },
        ],
      });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await solanaSplBalance("vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg", "USDC");
  assert.equal(out.balance_exact, "1.25");
  assert.equal(out.token_accounts, 2);
  assert.equal(out.token_symbol, "USDC");
});

test("0.3.5: wallet solana dispatch — malformed inputs error, unknown SPL declines, unsupported chains decline", async () => {
  await assert.rejects(
    () => walletBalance("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "solana", null),
    (e) => e.http === 400
  );
  await assert.rejects(() => walletBalance("not-base58!!!", "solana", null), (e) => e.http === 400);
  const spl = await walletBalance("vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg", "solana", "BONK");
  assert.equal(spl.status, "not_served");
  assert.equal(spl.balance, null);
  const uns = await walletBalance("vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg", "tron", null);
  assert.equal(uns.status, "not_served");
  assert.equal(uns.balance, null);
  assert.match(uns.answer, /not served/);
});

test("0.3.5: starknet headline is the l2 price in wei, falling back to l1", async (t) => {
  const realFetch = globalThis.fetch;
  const blk = (l2, l1) => (url, init) => {
    const body = JSON.parse(init?.body || "{}");
    const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
    if (body.method === "starknet_getBlockWithTxHashes") {
      return mk({
        block_number: 777,
        l2_gas_price: { price_in_wei: l2, price_in_fri: "0x10" },
        l1_gas_price: { price_in_wei: l1, price_in_fri: "0x20" },
        l1_data_gas_price: { price_in_wei: "0x1", price_in_fri: "0x1" },
      });
    }
    return new Response("nf", { status: 404 });
  };
  globalThis.fetch = blk("0x8b41a", "0x3f082b25");
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await starknetGas();
  assert.equal(out.headline_price, "l2_gas_price");
  assert.equal(out.gas_price_wei, String(0x8b41a));
  assert.equal(out.block_number, 777);
  assert.match(out.answer, /L2 gas price/);
  // zero l2 -> l1 headline
  globalThis.fetch = blk("0x0", "0x3f082b25");
  const out2 = await starknetGas();
  assert.equal(out2.headline_price, "l1_gas_price");
  assert.equal(out2.gas_price_wei, String(0x3f082b25));
});

test("0.3.5: bitcoin and solana gas declines carry native-unit facts, and degrade without them", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes("mempool.space")) {
      return new Response(JSON.stringify({ fastestFee: 12, halfHourFee: 8, hourFee: 5 }), { status: 200 });
    }
    const body = JSON.parse(init?.body || "{}");
    if (body.method === "getRecentPrioritizationFees") {
      const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
      return mk([{ prioritizationFee: 100 }, { prioritizationFee: 5000 }, { prioritizationFee: 900 }]);
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const btc = await gasPrice("Bitcoin");
  assert.equal(btc.status, "not_served");
  assert.equal(btc.gas_price_gwei, null);
  assert.match(btc.answer, /sat\/vB/);
  assert.match(btc.answer, /fastest ~12 sat\/vB/);
  const sol = await gasPrice("solana");
  assert.equal(sol.status, "not_served");
  assert.match(sol.answer, /lamports/);
  assert.match(sol.answer, /5,000 lamports/);
  assert.match(sol.answer, /900 micro-lamports/);
  // upstream failure -> decline without numbers, still honest
  globalThis.fetch = async () => new Response("down", { status: 500 });
  const btc2 = await gasPrice("bitcoin");
  assert.equal(btc2.status, "not_served");
  assert.equal(btc2.gas_price_gwei, null);
  assert.match(btc2.answer, /sat\/vB/);
  assert.equal(btc2.fee_rates_sat_per_vb, null);
  const zz = await gasPrice("Zzyzx Chain");
  assert.equal(zz.status, "not_served");
  assert.equal(zz.gas_price_gwei, null);
});

test("0.3.5: pool grammar parses dex/pair/fee and picks the largest exact reserve", async (t) => {
  const { parsePoolQuery } = await import("../src/tvl.mjs");
  const p = parsePoolQuery("Orca SOL/USDC 0.04% pool");
  assert.deepEqual({ dex: p.dex, a: p.a, b: p.b, fee: p.fee }, { dex: "orca", a: "SOL", b: "USDC", fee: 0.04 });
  assert.equal(parsePoolQuery("aave"), null);
  assert.equal(parsePoolQuery("SOL/USDC"), null, "no dex word -> not pool grammar");

  resetTvlCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("search/pools")) {
      return new Response(JSON.stringify({
        data: [
          { id: "solana_big", attributes: { name: "SOL / USDC", address: "BigPool", reserve_in_usd: "14975050.65" }, relationships: { dex: { data: { id: "orca" } } } },
          { id: "solana_small", attributes: { name: "SOL / USDC", address: "SmallPool", reserve_in_usd: "1000" }, relationships: { dex: { data: { id: "orca" } } } },
          { id: "solana_raydium", attributes: { name: "SOL / USDC", address: "RayPool", reserve_in_usd: "99999999" }, relationships: { dex: { data: { id: "raydium" } } } },
        ],
      }), { status: 200 });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await tvlLookup("Orca SOL/USDC 0.04% pool", null);
  assert.equal(out.verdict, "verified");
  assert.equal(out.tvl_usd, 14975050.65, "largest reserve among dex+pair-exact candidates, raydium excluded");
  assert.equal(out.pool_address, "BigPool");
  assert.equal(out.fee_tier_verified, false, "source carries no fee tiers — tier unverifiable");
  assert.match(out.answer, /fee tier could not be verified/);
  assert.equal(out.requested, "Orca SOL/USDC 0.04% pool");
  resetTvlCache();
});

test("0.3.5: tvl answers echo the asked name when it differs from canonical", async (t) => {
  resetTvlCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.endsWith("api.llama.fi/protocols")) return new Response(JSON.stringify([{ name: "Sky Lending", slug: "sky-lending", previousNames: ["MakerDAO"] }]), { status: 200 });
    if (u.endsWith("api.llama.fi/v2/chains")) return new Response(JSON.stringify([{ name: "Ethereum", tvl: 1e9 }]), { status: 200 });
    if (u.includes("api.llama.fi/protocol/sky-lending")) {
      return new Response(JSON.stringify({
        name: "Sky Lending",
        tvl: [{ totalLiquidityUSD: 5e9 }],
        currentChainTvls: { Ethereum: 5e9 },
      }), { status: 200 });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await tvlLookup("MakerDAO", null);
  assert.match(out.answer, /MakerDAO \(listed on DefiLlama as Sky Lending\)/);
  assert.equal(out.requested, "MakerDAO");
  assert.equal(out.tvl_usd, 5e9);
  resetTvlCache();
});

test("0.3.5: unknown tvl protocol declines with tvl_usd null", async (t) => {
  resetTvlCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.endsWith("api.llama.fi/protocols")) return new Response(JSON.stringify([{ name: "Aave", slug: "aave" }]), { status: 200 });
    if (u.endsWith("api.llama.fi/v2/chains")) return new Response(JSON.stringify([{ name: "Ethereum", tvl: 1e9 }]), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await tvlLookup("Zzyzx Nonexistent Protocol", null);
  assert.equal(out.status, "not_served");
  assert.equal(out.tvl_usd, null);
  assert.match(out.answer, /not a DeFi protocol/);
  resetTvlCache();
});

test("0.3.5: journal writes 0600 JSONL, rotates at 5 MB, and never breaks on failure", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "journal-test-"));
  const jp = join(dir, "j.jsonl");
  const prev = process.env.REQUEST_JOURNAL_PATH;
  t.after(() => {
    if (prev === undefined) delete process.env.REQUEST_JOURNAL_PATH;
    else process.env.REQUEST_JOURNAL_PATH = prev;
  });
  // off: no file
  delete process.env.REQUEST_JOURNAL_PATH;
  await journalWrite({ a: 1 });
  assert.equal(existsSync(jp), false);
  // on: one line per write, 0600 perms
  process.env.REQUEST_JOURNAL_PATH = jp;
  await journalWrite({ a: 1 });
  await journalWrite({ b: 2 });
  const lines = readFileSync2(jp, "utf8").trim().split("\n");
  assert.equal(lines.length, 2);
  assert.deepEqual(JSON.parse(lines[0]), { a: 1 });
  assert.equal((statSync(jp).mode & 0o777).toString(8), "600");
  // rotation: oversize file moves to .1 and keeps one backup
  writeFileSync(jp, "x".repeat(5 * 1024 * 1024 + 10));
  await journalWrite({ c: 3 });
  assert.equal(existsSync(`${jp}.1`), true);
  assert.deepEqual(JSON.parse(readFileSync2(jp, "utf8").trim()), { c: 3 });
  // write failure isolation: impossible path must not throw
  process.env.REQUEST_JOURNAL_PATH = "/proc/1/definitely-cannot-write/j.jsonl";
  await journalWrite({ d: 4 });
});

test("0.3.6: a short ticker aside never contradicts a named head chain", async () => {
  const { normalizeGasChain } = await import("../src/gas.mjs");
  assert.equal(normalizeGasChain("Base (ETH L2)"), "base");
  assert.equal(normalizeGasChain("Arbitrum One (ETH gas token)"), "arbitrum");
  assert.equal(normalizeGasChain("BNB Smart Chain (BSC, chain 56)"), "bsc");
  assert.throws(() => normalizeGasChain("Base (Arbitrum)"), /conflicting chains/);
  assert.throws(() => normalizeGasChain("Base (Ethereum)"), /conflicting chains/);
});

// ---------------------------------------------------------------------------
// 0.3.7 — answer wording (no numeric/verdict/confidence changes)
// ---------------------------------------------------------------------------

function stubLlama(t, { listEntry, detail }) {
  resetTvlCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.endsWith("api.llama.fi/protocols")) return new Response(JSON.stringify(listEntry ? [listEntry] : []), { status: 200 });
    if (u.endsWith("api.llama.fi/v2/chains")) return new Response(JSON.stringify([{ name: "Ethereum", tvl: 1e9 }]), { status: 200 });
    if (u.includes("api.llama.fi/protocol/rocket-pool")) return new Response(JSON.stringify(detail), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; resetTvlCache(); });
}

test("0.3.9: protocol TVL answer is terse (value + scope + source); category/chain/change move to fields", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool", category: "Liquid Staking", change_1d: 4.12, change_7d: 5.86 },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 738552054.82 }], currentChainTvls: { Ethereum: 738552054.82 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.match(out.answer, /^Rocket Pool has a total value locked \(TVL\) of about \$738\.55 million \(\$738,552,054\.82\) across all chains, according to DefiLlama, read at \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ\.$/);
  // the facts that used to be in the answer are kept, but only as fields
  assert.doesNotMatch(out.answer, /listed under|TVL changed|deployed on|Its TVL is on/);
  assert.equal(out.category, "Liquid Staking");
  assert.equal(out.change_1d_pct, 4.12);
  assert.equal(out.change_7d_pct, 5.86);
  assert.equal(out.n_chains, 1);
  assert.equal(out.largest_chain, "Ethereum");
  assert.equal(out.tvl_usd, 738552054.82);
  assert.ok(out.reason.includes(" Source: DefiLlama "));
});

test("0.3.9: missing category/change data leaves fields null; answer never prints null/undefined/NaN", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool", change_1d: null, change_7d: "n/a" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 738552054.82 }], currentChainTvls: { Ethereum: 738552054.82 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.doesNotMatch(out.answer, /null|undefined|NaN/);
  assert.equal(out.category, null);
  assert.equal(out.change_1d_pct, null);
  assert.equal(out.change_7d_pct, null);
});

test("0.3.9: negative change is a raw field, not in the scored answer", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool", change_7d: -3.5 },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 738552054.82 }], currentChainTvls: { Ethereum: 738552054.82 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.doesNotMatch(out.answer, /TVL changed/);
  assert.equal(out.change_7d_pct, -3.5);
  assert.equal(out.change_1d_pct, null);
});

test("0.3.9: multi-chain spread is in fields, not the answer", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8 }], currentChainTvls: { Ethereum: 4e8, Arbitrum: 1e8 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.doesNotMatch(out.answer, /deployed on/);
  assert.equal(out.n_chains, 2);
  assert.equal(out.largest_chain, "Ethereum");
  assert.equal(out.largest_chain_tvl_usd, 400000000);
});

test("0.3.9: chain-scoped answer is terse; global stays a field, scored figure is the chain's", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8 }], currentChainTvls: { Ethereum: 4e8, Arbitrum: 1e8 } },
  });
  const out = await tvlLookup("Rocket Pool", "ethereum");
  assert.match(out.answer, /^Rocket Pool has a total value locked \(TVL\) of about \$400\.00 million \(\$400,000,000\) on Ethereum, according to DefiLlama, read at \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ\.$/);
  assert.doesNotMatch(out.answer, /Across all chains|holds|TVL changed/);
  assert.equal(out.tvl_usd, 400000000);
  assert.equal(out.global_tvl_usd, 500000000);
});

test("0.3.7: chain_not_listed declines the chain figure without assuming zero", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8 }], currentChainTvls: { Ethereum: 5e8 } },
  });
  const out = await tvlLookup("Rocket Pool", "arbitrum");
  assert.match(out.answer, /lists no TVL for .* so no chain figure is returned rather than assuming zero/);
  assert.equal(out.tvl_usd, null);
  assert.equal(out.verdict, "not_served"); // 0.3.8: chain_not_listed is now an honest decline
  assert.equal(out.decline_reason, "chain_not_listed");
  assert.equal(out.global_tvl_usd, 500000000);
});

test("0.3.7: sub-million amounts print exact without 'about'", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 123456.78 }], currentChainTvls: { Ethereum: 123456.78 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.ok(out.answer.includes("$123,456.78"));
  assert.ok(!out.answer.includes("about"));
});

test("0.3.7: usdPhrase/usdApprox scaling units", () => {
  assert.equal(usdPhrase(4360234611.82), "about $4.36 billion ($4,360,234,611.82)");
  assert.equal(usdApprox(999999), null);
});

test("0.3.7: chain TVL answer wording", async (t) => {
  resetTvlCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.endsWith("api.llama.fi/protocols")) return new Response(JSON.stringify([]), { status: 200 });
    if (u.endsWith("api.llama.fi/v2/chains")) return new Response(JSON.stringify([{ name: "Ethereum", tvl: 6e10 }]), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; resetTvlCache(); });
  const out = await tvlLookup("Ethereum", null);
  assert.match(out.answer, /has a total value locked \(TVL\) of about .* across the DeFi protocols DefiLlama tracks on that chain/);
});

test("0.3.7: token supply answer carries grouped supply, raw, and decimals", async (t) => {
  stubErc20Rpc(t, { supply: 10n ** 27n, decimals: 18 });
  const out = await tokenSupply("UNI", null);
  assert.match(out.answer, /^The total supply of UNI \(0x[0-9a-fA-F]{40}\) on Ethereum is 1,000,000,000 UNI at block \d+ \(raw 1000000000000000000000000000 with 18 decimals\), read on-chain with totalSupply\(\)/);
  assert.equal(groupThousands("603501051.644182"), "603,501,051.644182");
  assert.equal(groupThousands("999"), "999");
  assert.equal(groupThousands("1000"), "1,000");
  assert.equal(groupThousands("0.000001"), "0.000001");
});

// ---------------------------------------------------------------------------
// 0.3.8 — resolver correctness overhaul
// ---------------------------------------------------------------------------

const P038_PARENTS = [
  { id: "parent#aave", name: "Aave" },
  { id: "parent#maker", name: "Sky" },
  { id: "parent#kamino-finance", name: "Kamino" },
  { id: "parent#lido", name: "Lido" },
  { id: "parent#uniswap", name: "Uniswap" },
  { id: "parent#curve-finance", name: "Curve Finance" },
];
const P038_LIST = [
  { slug: "aave-v3", name: "Aave V3", parentProtocol: "parent#aave", category: "Lending", tvl: 100 },
  { slug: "aave-v2", name: "Aave V2", parentProtocol: "parent#aave", category: "Lending", tvl: 50 },
  { slug: "sky-lending", name: "Sky Lending", parentProtocol: "parent#maker", category: "CDP", tvl: 80, previousNames: ["MakerDAO"] },
  { slug: "kamino-lend", name: "Kamino Lend", parentProtocol: "parent#kamino-finance", category: "Lending", tvl: 40 },
  { slug: "lido-core", name: "Lido Core", parentProtocol: "parent#lido", category: "Liquid Staking", tvl: 200 },
  { slug: "uniswap-v3", name: "Uniswap V3", parentProtocol: "parent#uniswap", category: "DEX", tvl: 150 },
  { slug: "curve-dex", name: "Curve DEX", parentProtocol: "parent#curve-finance", category: "DEX", tvl: 90 },
  { slug: "rocket-pool", name: "Rocket Pool", category: "Liquid Staking", tvl: 60 },
  { slug: "lightning-network", name: "Lightning Network", category: "Chain", tvl: 30 },
  { slug: "lightning-small", name: "Lightning Small", category: "Chain", tvl: 1 },
];

test("0.3.8: resolveProtocolSlug table matches the spec expectations", () => {
  const cases = [
    ["MakerDAO", "sky-lending", false],
    ["Maker", "sky-lending", false],
    ["Sky", "sky", true],
    ["Kamino", "kamino", true],
    ["lightning", "lightning-network", false],
    ["Lido Finance", "lido", true],
    ["Lido DAO", "lido", true],
    ["Uniswap DEX", "uniswap", true],
    ["Aave", "aave", true],
    ["AAVE", "aave", true],
    ["Aave V3", "aave-v3", false],
    ["Curve", "curve-finance", true],
    ["Rocket Pool", "rocket-pool", false],
  ];
  for (const [q, slug, isParent] of cases) {
    const r = resolveProtocolSlug(q, P038_LIST, P038_PARENTS);
    assert.equal(r.targetSlug, slug, `${q} -> ${slug} (got ${r.targetSlug})`);
    assert.equal(r.isParentProtocol, isParent, `${q} parent flag`);
  }
  const fuzzy = resolveProtocolSlug("lightning", P038_LIST, P038_PARENTS);
  assert.equal(fuzzy.fuzzy, true);
});

test("0.3.8: exact names win over generic-suffix stripping", () => {
  // "Lightning Network" is an exact protocol name — stripping "network" must
  // not reroute it anywhere else.
  const r = resolveProtocolSlug("Lightning Network", P038_LIST, P038_PARENTS);
  assert.equal(r.targetSlug, "lightning-network");
  assert.equal(r.isParentProtocol, false);
});

test("0.3.8: fuzzy reject carries up to 3 candidate names", () => {
  const list = [
    { slug: "alpha-one", name: "Alpha One", tvl: 100 },
    { slug: "alpha-two", name: "Alpha Two", tvl: 95 },
    { slug: "alpha-three", name: "Alpha Three", tvl: 90 },
    { slug: "alpha-four", name: "Alpha Four", tvl: 80 },
  ];
  assert.throws(() => resolveProtocolSlug("alpha", list, []), (e) => {
    assert.equal(e.http, 404);
    assert.deepEqual(e.candidates, ["Alpha One", "Alpha Two", "Alpha Three"]);
    return true;
  });
});

test("0.3.8: fuzzy accept requires only-one or 5x dominance", () => {
  const single = [{ slug: "beta-protocol", name: "Beta Protocol", tvl: 10 }];
  const r = resolveProtocolSlug("beta", single, []);
  assert.equal(r.targetSlug, "beta-protocol");
  assert.equal(r.fuzzy, true);
  const dominated = [
    { slug: "gamma-one", name: "Gamma One", tvl: 100 },
    { slug: "gamma-two", name: "Gamma Two", tvl: 10 },
  ];
  const r2 = resolveProtocolSlug("gamma", dominated, []);
  assert.equal(r2.targetSlug, "gamma-one");
  const notDominant = [
    { slug: "delta-one", name: "Delta One", tvl: 100 },
    { slug: "delta-two", name: "Delta Two", tvl: 30 },
  ];
  assert.throws(() => resolveProtocolSlug("delta", notDominant, []), /unknown DeFi protocol/);
});

test("0.3.8: query cleaning table (spec 1b)", async () => {
  const { cleanTvlQueryNoise } = await import("../src/tvl.mjs");
  const cases = [
    ["tvl of Aave", "Aave"],
    ["the total value locked in the aave protocol", "aave"],
    ["Aave's TVL", "Aave"],
    ["Aave TVL", "Aave"],
    ["what is the current TVL of Aave?", "Aave"],
    ["THE rocket pool", "rocket pool"],
    ["PancakeSwap protocol", "PancakeSwap"],
    ["TVL of Aave", "Aave"],
    ["Stellar DeFi", "Stellar"],
    ["the Stellar DeFi protocol", "Stellar"],
  ];
  for (const [input, expected] of cases) {
    assert.equal(cleanTvlQueryNoise(input), expected, `clean(${input})`);
  }
  // chain extraction still works on the cleaned text
  const p1 = parseTvlQuery("Aave V3 protocol on Ethereum");
  assert.equal(p1.query, "Aave V3");
  assert.ok(/ethereum/i.test(p1.chain));
  const p2 = parseTvlQuery("TVL of Aave on Arbitrum");
  assert.equal(p2.query, "Aave");
  assert.ok(/arbitrum/i.test(p2.chain));
});

function stubLlamaFull(t, { list = [], detail = {}, detailSlug = "rocket-pool", nowTvl, lite, detailStatus = 200 }) {
  resetTvlCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("lite/protocols2")) {
      if (lite === "fail") return new Response("err", { status: 500 });
      return new Response(JSON.stringify({ parentProtocols: lite || [] }), { status: 200 });
    }
    if (u.endsWith("api.llama.fi/protocols")) return new Response(JSON.stringify(list), { status: 200 });
    if (u.endsWith("api.llama.fi/v2/chains")) return new Response(JSON.stringify([]), { status: 200 });
    if (u.includes(`api.llama.fi/tvl/${detailSlug}`)) {
      if (nowTvl === undefined) return new Response("nf", { status: 404 });
      return new Response(JSON.stringify(nowTvl), { status: 200 });
    }
    if (u.includes(`api.llama.fi/protocol/${detailSlug}`)) {
      if (detailStatus !== 200) return new Response("bad", { status: detailStatus });
      return new Response(JSON.stringify(detail), { status: 200 });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; resetTvlCache(); });
}

test("0.3.8: /tvl current figure is preferred over the history tail", async (t) => {
  stubLlamaFull(t, {
    list: [{ name: "Rocket Pool", slug: "rocket-pool", tvl: 5e8 }],
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8, date: 1700000000 }], currentChainTvls: { Ethereum: 5e8 } },
    nowTvl: 6.2e8,
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.equal(out.tvl_usd, 620000000);
  assert.equal(out.global_tvl_usd, 620000000);
  assert.ok(out.tvl_source?.includes("api.llama.fi/tvl/rocket-pool"));
});

test("0.3.8: missing or invalid /tvl falls back to the history tail", async (t) => {
  stubLlamaFull(t, {
    list: [{ name: "Rocket Pool", slug: "rocket-pool" }],
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8, date: 1700000000 }], currentChainTvls: { Ethereum: 5e8 } },
    nowTvl: undefined, // 404
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.equal(out.tvl_usd, 500000000);
  assert.ok(!out.tvl_source);
});

test("0.3.8: lite catalogue failure falls back to marker logic without error", async (t) => {
  stubLlamaFull(t, {
    list: [{ name: "Aave V3", slug: "aave-v3", parentProtocol: "parent#aave" }],
    detail: { name: "Aave", tvl: [{ totalLiquidityUSD: 1e9, date: 1700000000 }], currentChainTvls: { Ethereum: 1e9 } },
    detailSlug: "aave",
    lite: "fail",
    nowTvl: undefined,
  });
  const out = await tvlLookup("Aave", null);
  assert.equal(out.is_parent_protocol, true);
  assert.equal(out.tvl_usd, 1000000000);
});

test("0.3.9: parent category is a field (shared category, else largest listing), never in the answer", async (t) => {
  // shared category across all children
  stubLlamaFull(t, {
    list: [
      { name: "Aave V3", slug: "aave-v3", parentProtocol: "parent#aave", category: "Lending", tvl: 100 },
      { name: "Aave V2", slug: "aave-v2", parentProtocol: "parent#aave", category: "Lending", tvl: 50 },
    ],
    detail: { name: "Aave", tvl: [{ totalLiquidityUSD: 1e9, date: 1 }], currentChainTvls: { Ethereum: 1e9 } },
    detailSlug: "aave",
    lite: [{ id: "parent#aave", name: "Aave" }],
    nowTvl: undefined,
  });
  const out = await tvlLookup("Aave", null);
  assert.equal(out.category, "Lending");
  assert.doesNotMatch(out.answer, /listed under|largest listing/);

  // mixed categories -> largest listing's category
  stubLlamaFull(t, {
    list: [
      { name: "Aave V3", slug: "aave-v3", parentProtocol: "parent#aave", category: "Lending", tvl: 100 },
      { name: "Aave Other", slug: "aave-other", parentProtocol: "parent#aave", category: "CDP", tvl: 50 },
    ],
    detail: { name: "Aave", tvl: [{ totalLiquidityUSD: 1e9, date: 1 }], currentChainTvls: { Ethereum: 1e9 } },
    detailSlug: "aave",
    lite: [{ id: "parent#aave", name: "Aave" }],
    nowTvl: undefined,
  });
  const out2 = await tvlLookup("Aave", null);
  assert.equal(out2.category, "Lending");
  assert.doesNotMatch(out2.answer, /listed under|largest listing/);

  // no children -> no category
  stubLlamaFull(t, {
    list: [],
    detail: { name: "Aave", tvl: [{ totalLiquidityUSD: 1e9, date: 1 }], currentChainTvls: { Ethereum: 1e9 } },
    detailSlug: "aave",
    lite: [{ id: "parent#aave", name: "Aave" }],
    nowTvl: undefined,
  });
  const out3 = await tvlLookup("Aave", null);
  assert.equal(out3.category, null);
  assert.doesNotMatch(out3.answer, /listed under|largest listing/);
});

test("0.3.8: chain_not_listed is a decline with global_tvl_usd set and tvl_usd null", async (t) => {
  stubLlamaFull(t, {
    list: [{ name: "Rocket Pool", slug: "rocket-pool" }],
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8, date: 1 }], currentChainTvls: { Ethereum: 5e8 } },
    nowTvl: undefined,
  });
  const out = await tvlLookup("Rocket Pool", "arbitrum");
  assert.equal(out.status, "not_served");
  assert.equal(out.verdict, "not_served");
  assert.equal(out.tvl_usd, null);
  assert.equal(out.global_tvl_usd, 500000000);
  assert.equal(out.decline_reason, "chain_not_listed");
  assert.equal(out.requested_chain, "arbitrum");
  assert.match(out.answer, /lists no TVL for .* so no chain figure is returned rather than assuming zero/);
});

test("0.3.8: fuzzy match carries closest-listing echo, match field and 0.85 confidence", async (t) => {
  stubLlamaFull(t, {
    list: [{ name: "Lightning Network", slug: "lightning-network", tvl: 30 }],
    detail: { name: "Lightning Network", tvl: [{ totalLiquidityUSD: 3e7, date: 1 }], currentChainTvls: { Bitcoin: 3e7 } },
    detailSlug: "lightning-network",
    lite: [],
    nowTvl: undefined,
  });
  const out = await tvlLookup("lightning", null);
  assert.equal(out.match, "closest_listing");
  assert.equal(out.confidence, 0.85);
  assert.match(out.answer, /lightning \(closest DefiLlama listing: Lightning Network\)/);
});

// --- Orca (spec 1g) ---
function stubOrca(t, { orcaRows = null, orcaStatus = 200, geckoRows = [] }) {
  resetTvlCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("api.orca.so")) {
      if (orcaStatus !== 200) return new Response("err", { status: orcaStatus });
      return new Response(JSON.stringify({ data: orcaRows || [] }), { status: 200 });
    }
    if (u.includes("geckoterminal")) {
      return new Response(JSON.stringify({ data: geckoRows }), { status: 200 });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; resetTvlCache(); });
}

const ORCA_ROW = (addr, symA, symB, feeRate, tickSpacing, tvl) => ({
  address: addr,
  feeRate,
  tickSpacing,
  tvlUsdc: String(tvl),
  tokenA: { symbol: symA },
  tokenB: { symbol: symB },
});

test("0.3.8: orca pool tier match answers from the Orca API", async (t) => {
  stubOrca(t, {
    orcaRows: [
      ORCA_ROW("Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE", "SOL", "USDC", 400, 4, 15_062_181.3),
      ORCA_ROW("otherpooladdress", "SOL", "USDC", 3000, 64, 99_000_000),
    ],
  });
  const out = await tvlLookup("orca SOL/USDC 0.04% pool", null);
  assert.equal(out.verdict, "verified");
  assert.equal(out.pool_address, "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE");
  assert.equal(out.tvl_usd, 15062181.3);
  assert.equal(out.fee_tier_pct, 0.04);
  assert.equal(out.tick_spacing, 4);
  assert.equal(out.source, "https://api.orca.so/v2/solana/pools/Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE");
  assert.match(out.answer, /^The Orca SOL\/USDC 0\.04% pool \(Whirlpool Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE, tick spacing 4\) holds .* in total value locked according to Orca's pool API/);
});

test("0.3.8: orca no-tier ask takes the largest pool and states its tier", async (t) => {
  stubOrca(t, {
    orcaRows: [
      ORCA_ROW("smallpool", "SOL", "USDC", 400, 4, 1_000),
      ORCA_ROW("bigpool", "SOL", "USDC", 3000, 64, 5_000_000),
    ],
  });
  const out = await tvlLookup("orca SOL/USDC pool", null);
  assert.equal(out.pool_address, "bigpool");
  assert.equal(out.fee_tier_pct, 0.3);
});

test("0.3.8: orca API failure falls through to GeckoTerminal", async (t) => {
  stubOrca(t, {
    orcaStatus: 500,
    geckoRows: [{
      id: "solana_geckopool",
      attributes: { name: "SOL / USDC 0.04%", address: "geckopooladdr", reserve_in_usd: "15000000" },
      relationships: { dex: { data: { id: "orca" } } },
    }],
  });
  const out = await tvlLookup("orca SOL/USDC pool", null);
  assert.equal(out.pool_address, "geckopooladdr");
  assert.match(out.answer, /GeckoTerminal/);
});

test("0.3.8: orca wrong-tier-only falls through to GeckoTerminal", async (t) => {
  stubOrca(t, {
    orcaRows: [ORCA_ROW("orcaonly", "SOL", "USDC", 3000, 64, 5_000_000)], // only a 0.3% pool
    geckoRows: [{
      id: "solana_geckopool",
      attributes: { name: "SOL / USDC 0.04%", address: "geckopooladdr", reserve_in_usd: "15000000" },
      relationships: { dex: { data: { id: "orca" } } },
    }],
  });
  const out = await tvlLookup("orca SOL/USDC 0.04% pool", null);
  assert.equal(out.pool_address, "geckopooladdr");
});

// --- token native guard / ranking / labels / casing / chains ---

test("0.3.8: native coin guard declines ETH, bitcoin, and scoped ETH on base", async (t) => {
  for (const input of ["ETH", "bitcoin"]) {
    const out = await tokenSupply(input, null);
    assert.equal(out.status, "not_served", input);
    assert.equal(out.decline_reason, "native_asset");
    assert.equal(out.total_supply, null);
  }
  const eth = await tokenSupply("ETH", null);
  assert.match(eth.answer, /ETH is the native coin of Ethereum, not an ERC-20 token/);
  assert.match(eth.answer, /'WETH on ethereum'/);
  const btc = await tokenSupply("BTC", null);
  assert.match(btc.answer, /BTC is the native coin of Bitcoin/);
  const scoped = await tokenSupply("ETH", "base");
  assert.equal(scoped.status, "not_served");
  assert.match(scoped.answer, /ETH is the native coin of Base/);
});

test("0.3.8: unscoped POL still resolves as an ERC-20 and 0x input is never guarded", async (t) => {
  stubErc20Rpc(t, { supply: 10n ** 28n, decimals: 18 });
  const pol = await tokenSupply("POL", null);
  assert.equal(pol.status ?? "ok", "ok");
  assert.notEqual(pol.total_supply, null);
  // a 0x address named like nothing else must pass through to chain probing —
  // the stub answers totalSupply for every chain so the multi-chain error proves no guard fired
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("nf", { status: 404 });
  t.after(() => { globalThis.fetch = realFetch; });
  try {
    await tokenSupply("0x0000000000000000000000000000000000000001", null);
  } catch (e) {
    assert.ok(!/native coin/.test(e.message));
  }
});

function stubBlockscoutMulti(t, byChain) {
  const realFetch = globalThis.fetch;
  const counts = {};
  globalThis.fetch = async (url) => {
    const u = new URL(String(url));
    const host = u.host;
    const chain =
      host.includes("eth.blockscout") ? "ethereum" :
      host.includes("base.blockscout") ? "base" :
      host.includes("arbitrum.blockscout") ? "arbitrum" :
      host.includes("polygon.blockscout") ? "polygon" :
      host.includes("optimism") ? "optimism" : null;
    if (chain) {
      counts[chain] = (counts[chain] || 0) + 1;
      const behavior = byChain[chain];
      if (!behavior) return new Response("nf", { status: 404 });
      if (behavior.failTimes && counts[chain] <= behavior.failTimes) {
        return new Response("err", { status: 500 });
      }
      if (behavior.alwaysFail) return new Response("err", { status: 500 });
      return new Response(JSON.stringify({ items: behavior.items || [] }), { status: 200 });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  return counts;
}

const bsItem = (sym, holders, mcap, addr) => ({
  type: "ERC-20", symbol: sym, name: sym, address_hash: addr || "0x" + "ab".repeat(20),
  holders_count: holders, circulating_market_cap: mcap,
});

test("0.3.8: ranking — ethereum candidate wins over a bridged copy with a larger market cap", async (t) => {
  stubBlockscoutMulti(t, {
    ethereum: { items: [bsItem("FOOX", 3000, 1e6)] },
    base: { items: [bsItem("FOOX", 9000, 5e9)] },
  });
  const out = await resolveTokenAcrossChains("FOOX");
  assert.equal(out.chain, "ethereum");
  assert.match(out.chainBasis, /resolved by indexer search to the market-priced Ethereum mainnet contract \(3000 holders\) — other tokens can share this symbol/);
});

test("0.3.8: ranking — a candidate without market cap never wins; most holders otherwise", async (t) => {
  stubBlockscoutMulti(t, {
    ethereum: { items: [] },
    base: { items: [bsItem("FOOY", 90000, 0)] }, // no market cap -> disqualified
    arbitrum: { items: [bsItem("FOOY", 500, 1e6)] },
    polygon: { items: [bsItem("FOOY", 2000, 1e6)] },
  });
  const out = await resolveTokenAcrossChains("FOOY");
  assert.equal(out.chain, "polygon"); // most holders among qualifiers
  assert.match(out.chainBasis, /widest holder base \(2000 holders\); no qualifying Ethereum contract/);
});

test("0.3.8: ranking — ethereum indexer error after retries is a 503", async (t) => {
  stubBlockscoutMulti(t, {
    ethereum: { alwaysFail: true },
    base: { items: [bsItem("FOOZ", 5000, 1e6)] },
  });
  await assert.rejects(() => resolveTokenAcrossChains("FOOZ"), (e) => {
    assert.equal(e.http, 503);
    assert.match(e.message, /token indexer for ethereum is unavailable/);
    return true;
  });
});

test("0.3.8: ranking — retry succeeds on a later attempt", async (t) => {
  const counts = stubBlockscoutMulti(t, {
    ethereum: { failTimes: 1, items: [bsItem("FOOR", 5000, 1e6)] },
  });
  const out = await resolveTokenAcrossChains("FOOR");
  assert.equal(out.chain, "ethereum");
  assert.ok((counts.ethereum || 0) >= 2, `expected a retry, got ${counts.ethereum}`);
});

test("0.3.8: label cleanup — trailing token/coin and leading the", async (t) => {
  const { resolveTokenStatic, stripTokenLabelNoise } = await import("../src/token.mjs");
  assert.equal(stripTokenLabelNoise("Uniswap token"), "Uniswap");
  assert.equal(stripTokenLabelNoise("the uniswap"), "uniswap");
  assert.equal(resolveTokenStatic("Uniswap token", "ethereum")?.symbol, "UNI");
  assert.equal(resolveTokenStatic("Lido DAO Token", "ethereum")?.symbol, "LDO");
  assert.equal(resolveTokenStatic("USD Coin", "base")?.symbol, "USDC"); // real names survive
});

test("0.3.8: on-chain symbol casing wins when it matches the resolved symbol", async (t) => {
  // proper ABI encoding of the dynamic string "rsETH": offset, length, data
  const str = "rsETH";
  const hex = Buffer.from(str, "utf8").toString("hex");
  const enc = "0x"
    + (32).toString(16).padStart(64, "0")
    + str.length.toString(16).padStart(64, "0")
    + hex.padEnd(64, "0");
  stubErc20Rpc(t, { supply: 10n ** 27n, decimals: 18, symbolHex: enc });
  const out = await tokenSupply("RSETH", null);
  assert.equal(out.token_symbol, "rsETH");
  assert.match(out.answer, /total supply of rsETH/);
});

test("0.3.8: unsupported chain is a decline naming the served chains", async () => {
  const out = await tokenSupply("USDC", "solana");
  assert.equal(out.status, "not_served");
  assert.equal(out.decline_reason, "unsupported_chain");
  assert.match(out.answer, /solana.*not a chain this deployment serves/i);
  assert.match(out.answer, /ethereum, base, polygon, arbitrum, optimism, bsc, avalanche/);
});

test("0.3.8: token answer uses the chain display name", async (t) => {
  stubErc20Rpc(t, { supply: 10n ** 27n, decimals: 18 });
  const out = await tokenSupply("UNI", null);
  assert.match(out.answer, / on Ethereum is /);
  assert.equal(out.chain, "ethereum"); // canonical id unchanged
});

// --- beacon validator decline ---

function stubBeacon(t, behaviors) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("/eth/v1/beacon/headers/head")) return new Response("nf", { status: 404 });
    if (!u.includes("/validators/")) return new Response("nf", { status: 404 });
    const host = new URL(u).host;
    const b = behaviors[host] || behaviors.default || { status: 404 };
    if (b.timeout) throw new Error("the operation timed out");
    if (b.status !== 200) return new Response("nf", { status: b.status });
    return new Response(JSON.stringify(b.body), { status: 200 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
}

test("0.3.8: validator 404 everywhere is a decline with null effective balance", async (t) => {
  stubBeacon(t, { default: { status: 404 } });
  const out = await validatorPerformance("99999999", { chain: "ethereum" });
  assert.equal(out.status, "not_served");
  assert.equal(out.verdict, "not_served");
  assert.equal(out.validator_index, 99999999);
  assert.equal(out.effective_balance, null);
  assert.equal(out.status_detail, "not_found");
  assert.equal(out.answer, "Validator 99999999 was not found in the Ethereum beacon state: no validator has that index. Effective balance is unknown (null), not zero.");
});

test("0.3.8: validator one 404 + one timeout stays an error", async (t) => {
  stubBeacon(t, {
    "ethereum-beacon-api.publicnode.com": { status: 404 },
    "lodestar-mainnet.chainsafe.io": { timeout: true },
  });
  await assert.rejects(() => validatorPerformance("99999999", { chain: "ethereum" }));
});

// --- 0.3.8 rework round (A1-A5) ---

test("0.3.8r: echo uses the cleaned query, not the raw ask (A1)", async (t) => {
  const detail = { name: "Aave", tvl: [{ totalLiquidityUSD: 1e9, date: 1 }], currentChainTvls: { Ethereum: 1e9 } };
  for (const ask of ["TVL of Aave", "Aave's TVL"]) {
    stubLlamaFull(t, {
      list: [{ name: "Aave V3", slug: "aave-v3", parentProtocol: "parent#aave" }],
      detail, detailSlug: "aave", lite: [{ id: "parent#aave", name: "Aave" }], nowTvl: undefined,
    });
    const out = await tvlLookup(ask, null);
    assert.match(out.answer, /^Aave has a total value locked/, `${ask}: ${out.answer.slice(0, 80)}`);
    assert.equal(out.requested, ask); // raw ask preserved in requested
    assert.ok(!out.answer.includes("listed on DefiLlama as"), "no echo decoration when names match");
  }
});

test("0.3.8r: cleaned generic suffix still echoes when it differs from canonical (A1)", async (t) => {
  stubLlamaFull(t, {
    list: [{ name: "Uniswap V3", slug: "uniswap-v3", parentProtocol: "parent#uniswap" }],
    detail: { name: "Uniswap", tvl: [{ totalLiquidityUSD: 2e9, date: 1 }], currentChainTvls: { Ethereum: 2e9 } },
    detailSlug: "uniswap", lite: [{ id: "parent#uniswap", name: "Uniswap" }], nowTvl: undefined,
  });
  const out = await tvlLookup("the Uniswap protocol", null);
  assert.match(out.answer, /^Uniswap has a total value locked/, out.answer.slice(0, 90));
});

test("0.3.8r: chain-scoped echo uses the cleaned protocol name (A1)", async (t) => {
  stubLlamaFull(t, {
    list: [{ name: "Aave V3", slug: "aave-v3", parentProtocol: "parent#aave" }],
    detail: { name: "Aave V3", tvl: [{ totalLiquidityUSD: 1e9, date: 1 }], currentChainTvls: { Ethereum: 8e8, Arbitrum: 2e8 } },
    detailSlug: "aave-v3", lite: [{ id: "parent#aave", name: "Aave" }], nowTvl: undefined,
  });
  const out = await tvlLookup("Aave V3 protocol on Ethereum", null);
  assert.match(out.answer, /^Aave V3 has a total value locked \(TVL\) of .* on Ethereum/, out.answer.slice(0, 120));
});

test("0.3.8r: evidence hash covers the reported figure (A2)", async (t) => {
  stubLlamaFull(t, {
    list: [{ name: "Rocket Pool", slug: "rocket-pool" }],
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8, date: 1 }], currentChainTvls: { Ethereum: 5e8 } },
    nowTvl: 6.2e8,
  });
  const out = await tvlLookup("Rocket Pool", null);
  const { evidenceHash: eh } = await import("../src/rpc.mjs");
  // recompute: the hash input includes the actual global figure and its source
  const expect = eh({ slug: "rocket-pool", name: "Rocket Pool", globalTvlUsd: 620000000, tvlSource: "https://api.llama.fi/tvl/rocket-pool", tvlTail: { totalLiquidityUSD: 5e8, date: 1 }, cleanChainTvls: { Ethereum: 5e8 }, chain: null });
  assert.equal(out.evidence_sha256, expect);
});

test("0.3.8r: dynamic resolution field and confidence 0.85 when unscoped (A3)", async (t) => {
  // stub blockscout so only a dynamic ethereum hit exists, plus RPC reads
  const realFetch = globalThis.fetch;
  const word = (n) => "0x" + n.toString(16).padStart(64, "0");
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    const body = JSON.parse(init?.body || "{}");
    const mk = (result) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200 });
    if (body.method === "eth_blockNumber") return mk("0x100");
    if (body.method === "eth_call") {
      const data = body.params?.[0]?.data || "";
      if (data.startsWith("0x18160ddd")) return mk(word(10n ** 27n));
      if (data.startsWith("0x313ce567")) return mk(word(18n));
      if (data.startsWith("0x95d89b41")) return mk("0x");
    }
    if (u.includes("eth.blockscout.com")) {
      return new Response(JSON.stringify({ items: [{ type: "ERC-20", symbol: "DYNX", name: "DYNX", address_hash: "0x" + "cd".repeat(20), holders_count: 5000, circulating_market_cap: 1e6 }] }), { status: 200 });
    }
    if (u.includes("blockscout") || u.includes("optimism")) return new Response(JSON.stringify({ items: [] }), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await tokenSupply("DYNX", null);
  assert.equal(out.resolution, "dynamic_indexer");
  assert.equal(out.confidence, 0.85);
  assert.match(out.answer, /resolved by indexer search|no chain named/);
});

test("0.3.8r: static registry resolution field (A3)", async (t) => {
  stubErc20Rpc(t, { supply: 10n ** 27n, decimals: 18 });
  const out = await tokenSupply("UNI", null);
  assert.equal(out.resolution, "static_registry");
  assert.equal(out.confidence, 1.0);
});

test("0.3.8r: unpriced chain-scoped indexer match is declined (A4)", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("base.blockscout.com")) {
      return new Response(JSON.stringify({ items: [{ type: "ERC-20", symbol: "STORJ", name: "STORJPROTOCOL", address_hash: "0x18FE1524d91d83728fA407247E37699E3BeE7f37", holders_count: 156, circulating_market_cap: 0 }] }), { status: 200 });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await tokenSupply("STORJ", "base");
  assert.equal(out.status, "not_served");
  assert.equal(out.decline_reason, "unpriced_match");
  assert.match(out.answer, /exists on Base at 0x18FE1524d91d83728fA407247E37699E3BeE7f37 \(156 holders\) but carries no market price/);
  assert.match(out.answer, /Pass the 0x contract address/);
});

test("0.3.8r: priced candidates order ahead of unpriced ones (A4)", async (t) => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("eth.blockscout.com")) {
      return new Response(JSON.stringify({ items: [
        { type: "ERC-20", symbol: "PRX", name: "PRX", address_hash: "0x" + "aa".repeat(20), holders_count: 99999, circulating_market_cap: 0 },
        { type: "ERC-20", symbol: "PRX", name: "PRX", address_hash: "0x" + "bb".repeat(20), holders_count: 100, circulating_market_cap: 5e5 },
      ] }), { status: 200 });
    }
    if (u.includes("blockscout") || u.includes("optimism")) return new Response(JSON.stringify({ items: [] }), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const hit = await resolveTokenAcrossChains("PRX");
  assert.equal(hit.address, "0x" + "bb".repeat(20)); // priced beats holder count
  assert.equal(hit.priced, true);
});

test("0.3.8r: validator pubkey not-found wording (A5)", async (t) => {
  stubBeacon(t, { default: { status: 404 } });
  const pk = "0x" + "ef".repeat(48);
  const out = await validatorPerformance(pk, { chain: "ethereum" });
  assert.equal(out.status, "not_served");
  assert.match(out.answer, /no validator has that public key\. Effective balance is unknown \(null\), not zero\./);
});
