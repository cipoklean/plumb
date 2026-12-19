// Offline unit tests — behavioral checks covering parsing, BigInt scaling,
// beacon epoch normalization, ABI string decoding, and YAML schema compliance.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { epochOrNull, normalizeValidatorId } from "../src/beacon.mjs";
import { normalizeGasChain, computeQuorumConfidence, round6, gasPrice, starknetGas } from "../src/gas.mjs";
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
    ["MakerDAO", "sky", true],
    ["Maker", "sky", true],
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
  assert.ok(src.includes('version: "0.3.7"'));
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
    assert.match(out.answer, /approximate context/);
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
    assert.match(out.verdict, /chain_not_listed/);
  } finally {
    globalThis.fetch = realFetch;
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
    if (u.endsWith("api.llama.fi/protocols")) return new Response(JSON.stringify([{ name: "Sky", slug: "sky-lending" }]), { status: 200 });
    if (u.endsWith("api.llama.fi/v2/chains")) return new Response(JSON.stringify([{ name: "Ethereum", tvl: 1e9 }]), { status: 200 });
    if (u.includes("api.llama.fi/protocol/sky")) {
      return new Response(JSON.stringify({
        name: "Sky",
        tvl: [{ totalLiquidityUSD: 5e9 }],
        currentChainTvls: { Ethereum: 5e9 },
      }), { status: 200 });
    }
    return new Response("nf", { status: 404 });
  };
  t.after(() => { globalThis.fetch = realFetch; });
  const out = await tvlLookup("MakerDAO", null);
  assert.match(out.answer, /MakerDAO \(listed on DefiLlama as Sky\)/);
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

test("0.3.7: protocol TVL answer carries grouped amount, category, chain, and 1d/7d change", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool", category: "Liquid Staking", change_1d: 4.12, change_7d: 5.86 },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 738552054.82 }], currentChainTvls: { Ethereum: 738552054.82 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.match(out.answer, /Rocket Pool has a total value locked \(TVL\) of about \$738\.55 million \(\$738,552,054\.82\), according to DefiLlama, read at \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ\./);
  assert.match(out.answer, /It is listed under Liquid Staking\./);
  assert.match(out.answer, /Its TVL is on Ethereum\./);
  assert.match(out.answer, /TVL changed \+4\.12% over 1 day and \+5\.86% over 7 days/);
  assert.equal(out.tvl_usd, 738552054.82);
  const firstSentence = "Rocket Pool has a total value locked (TVL) of about $738.55 million ($738,552,054.82), according to DefiLlama, read at ";
  assert.ok(out.reason.startsWith(firstSentence.slice(0, 80)));
  assert.ok(out.reason.includes(" Source: DefiLlama "));
});

test("0.3.7: missing category/change data omits clauses; never prints null/undefined/NaN", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool", change_1d: null, change_7d: "n/a" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 738552054.82 }], currentChainTvls: { Ethereum: 738552054.82 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.doesNotMatch(out.answer, /listed under/);
  assert.doesNotMatch(out.answer, /TVL changed/);
  assert.doesNotMatch(out.answer, /null|undefined|NaN/);
});

test("0.3.7: negative change renders signed; single-sided change only", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool", change_7d: -3.5 },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 738552054.82 }], currentChainTvls: { Ethereum: 738552054.82 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.match(out.answer, /TVL changed -3\.50% over 7 days/);
  assert.doesNotMatch(out.answer, /over 1 day/);
});

test("0.3.7: multi-chain protocol names the largest deployment", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8 }], currentChainTvls: { Ethereum: 4e8, Arbitrum: 1e8 } },
  });
  const out = await tvlLookup("Rocket Pool", null);
  assert.match(out.answer, /It is deployed on 2 chains; the largest is /);
});

test("0.3.7: chain-scoped match keeps chain figure scored and global in text", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8 }], currentChainTvls: { Ethereum: 4e8, Arbitrum: 1e8 } },
  });
  const out = await tvlLookup("Rocket Pool", "ethereum");
  assert.match(out.answer, / on Ethereum, according to DefiLlama, read at /);
  assert.match(out.answer, /Across all chains .* holds /);
  assert.equal(out.tvl_usd, 400000000);
  assert.equal(out.global_tvl_usd, 500000000);
  assert.doesNotMatch(out.answer, /TVL changed/);
});

test("0.3.7: chain_not_listed declines the chain figure without assuming zero", async (t) => {
  stubLlama(t, {
    listEntry: { name: "Rocket Pool", slug: "rocket-pool" },
    detail: { name: "Rocket Pool", tvl: [{ totalLiquidityUSD: 5e8 }], currentChainTvls: { Ethereum: 5e8 } },
  });
  const out = await tvlLookup("Rocket Pool", "arbitrum");
  assert.match(out.answer, /lists no TVL for .* so no chain figure is returned rather than assuming zero/);
  assert.equal(out.tvl_usd, null);
  assert.equal(out.verdict, "chain_not_listed");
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
  assert.match(out.answer, /^The total supply of UNI \(0x[0-9a-fA-F]{40}\) on ethereum is 1,000,000,000 UNI at block \d+ \(raw 1000000000000000000000000000 with 18 decimals\), read on-chain with totalSupply\(\)/);
  assert.equal(groupThousands("603501051.644182"), "603,501,051.644182");
  assert.equal(groupThousands("999"), "999");
  assert.equal(groupThousands("1000"), "1,000");
  assert.equal(groupThousands("0.000001"), "0.000001");
});
