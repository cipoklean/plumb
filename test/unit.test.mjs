// Offline unit tests — behavioral checks covering parsing, BigInt scaling,
// beacon epoch normalization, ABI string decoding, and YAML schema compliance.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { epochOrNull, normalizeValidatorId } from "../src/beacon.mjs";
import { normalizeGasChain, computeQuorumConfidence, round6 } from "../src/gas.mjs";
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
import { ensNamehash, keccak256Hex, isValidEvmAddress, validateEnsName, extractWalletParamsFromQuery } from "../src/wallet.mjs";
import { extractCleanChainTvls, parseTvlQuery, resolveProtocolSlug, tvlLookup } from "../src/tvl.mjs";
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

test("parseTokenRequest refuses cross-chain aggregate supply asks with http 400", () => {
  for (const q of [
    "USDC across all chains",
    "total supply of USDT on all chains",
    "multi-chain USDC supply",
    "aggregate supply of WETH",
    "global circulating USDC",
  ]) {
    assert.throws(() => parseTokenRequest(q, null), (e) => {
      assert.equal(e.http, 400);
      assert.match(e.message, /cross-chain aggregate supply/);
      return true;
    }, q);
  }
  // A plain single-chain ask still parses.
  assert.deepEqual(parseTokenRequest("USDC on base", null), { tokenInput: "USDC", chain: "base", chainGiven: true });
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
  assert.deepEqual(p, { address: "vitalik.eth", chain: "Base", token: "USDC" });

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
  assert.ok(src.includes('version: "0.3.2"'));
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

test("/v1/token-supply refuses cross-chain aggregate via ?query= exactly like ?token=", async () => {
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
    assert.equal(viaQuery.signal_status, "error");
    assert.equal(viaToken.signal_status, "error");
    assert.match(viaQuery.error, /cross-chain aggregate supply/);
    // The raw-query guard must produce the identical refusal as the token param.
    assert.equal(viaQuery.error, viaToken.error);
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
    assert.equal(scoped.tvl_usd, 0);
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
