#!/usr/bin/env node
// preflight.mjs — On-chain preflight gate powered by Plumbline (Mission 14 / Track 01).
//
// Evaluates either an Ethereum staking validator or an EVM ERC-20 token before an
// agent commits funds, returning a deterministic PASS / HOLD / REJECT decision with
// exact source attribution, SHA-256 evidence digests, and (in --telegraph mode) paid
// Telegraph receipts and total USDC cost.
//
// Modes:
//   --direct     (default) calls Plumbline's HTTP endpoint directly (zero spend)
//   --telegraph  buys every check via Telegraph (escrow/x402) pinned to plumbline
//   --demo       runs 4 curated scenarios (healthy 0x02 validator, slashed validator,
//                chain-isolated Polygon USDT, and an explicit fail-closed error case)

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_BASE = process.env.PLUMB_BASE_URL || "http://localhost:8710";
const DEFAULT_PURSE = process.env.PURSE_PATH || resolve(process.env.HOME || "/home/ubuntu", "telegraph-purse/dist/purse.js");

// Evidence freshness: the as_of timestamp must sit within [-5s, +120s] of
// now — anything older or impossible is stale evidence, never a PASS input.
export const fresh = (x) => {
  const age = Date.now() - Date.parse(x?.as_of);
  return age >= -5000 && age <= 120000;
};

const validBal = (v) => Number.isSafeInteger(v) && v > 0 && v <= 2.1e12;

/**
 * H-05 validator gate. PASS requires EVERY prerequisite explicitly present:
 * matching index, ethereum chain, explicit active_ongoing status,
 * slashed === false, a valid positive integer effective balance, and fresh
 * valid gas evidence on ethereum. Known slashed/exited/zero validators are
 * REJECT; anything missing, stale, mismatched or invalid is HOLD — never a
 * synthesized pass. The registered validator output maps only
 * effective_balance, so missing status/index can never be fabricated into one.
 */
export function decideValidator({ validator, gas, expectedIndex, maxGasGwei = 50 }) {
  const hold = (reason) => ({ decision: "HOLD", reason });
  if (!Number.isFinite(maxGasGwei) || maxGasGwei <= 0 || !/^\d+$/.test(String(expectedIndex)) || Number(expectedIndex) > 1e9 || !Number.isSafeInteger(validator?.validator_index)) {
    return hold("Invalid or missing target, response index or gas ceiling");
  }
  if (!validator || validator.signal_status !== "ok") {
    return hold(`validator state unavailable (${validator?.error || "no response"})`);
  }
  // Index match: the answer must be about the validator we asked for.
  if (expectedIndex != null) {
    if (validator.validator_index == null) {
      return hold("validator response carries no validator_index — cannot confirm it answers for the target");
    }
    if (String(validator.validator_index) !== String(Number(expectedIndex))) {
      return hold(`validator response index ${validator.validator_index} does not match target ${expectedIndex}`);
    }
  }
  if (String(validator.chain || "").toLowerCase() !== "ethereum") {
    return hold(`validator response chain '${validator.chain ?? "missing"}' is not ethereum`);
  }
  if (typeof validator.status !== "string" || !validator.status) {
    return hold("validator response carries no status — cannot confirm active state");
  }
  // Known disqualifiers -> REJECT.
  if (validator.slashed === true) {
    return {
      decision: "REJECT",
      reason: `validator ${validator.validator_index} has been SLASHED (status=${validator.status}, effective_balance=${validator.effective_balance} gwei)`,
    };
  }
  const st = String(validator.status);
  if (st.startsWith("withdrawal") || st.startsWith("exited")) {
    return {
      decision: "REJECT",
      reason: `validator ${validator.validator_index} is exited/withdrawn (status=${validator.status})`,
    };
  }
  if (validator.effective_balance != null && Number(validator.effective_balance) === 0) {
    return {
      decision: "REJECT",
      reason: `validator ${validator.validator_index} has zero effective balance`,
    };
  }
  // Positive proof requirements — missing/invalid pieces are HOLD.
  if (validator.slashed !== false) {
    return hold("slashed flag missing or not explicitly false");
  }
  if (st !== "active_ongoing") {
    return hold(`validator status '${st}' is not explicitly active_ongoing`);
  }
  if (!validBal(validator.effective_balance)) {
    return hold(`effective_balance '${validator.effective_balance}' is not a valid positive integer within canonical bounds`);
  }
  if (!fresh(validator)) {
    return hold(`validator evidence is stale (as_of=${validator.as_of || "missing"})`);
  }
  if (!gas || gas.signal_status !== "ok") {
    return hold(`ethereum gas evidence unavailable (${gas?.error || "no response"})`);
  }
  if (String(gas.chain || "").toLowerCase() !== "ethereum") {
    return hold(`gas evidence chain '${gas.chain ?? "missing"}' is not ethereum`);
  }
  if (typeof gas.gas_price_gwei !== "number" || !Number.isFinite(gas.gas_price_gwei) || gas.gas_price_gwei < 0) {
    return hold("gas price missing or not a finite number");
  }
  if (!fresh(gas)) {
    return hold(`gas evidence is stale (as_of=${gas.as_of || "missing"})`);
  }
  if (gas.gas_price_gwei > maxGasGwei) {
    return hold(`ethereum gas ${gas.gas_price_gwei} gwei exceeds preflight ceiling ${maxGasGwei} gwei`);
  }
  return {
    decision: "PASS",
    reason: `validator ${validator.validator_index} is active_ongoing with effective_balance=${validator.effective_balance} gwei (${validator.effective_balance_eth ?? Number(validator.effective_balance) / 1e9} ETH), explicitly never slashed` +
      (validator.validator_type === "consolidated_or_compounding" ? " [0x02 consolidated]" : "") +
      `, gas=${gas.gas_price_gwei} gwei`,
  };
}

/**
 * H-05 token gate. PASS requires verified identities and evidence: the supply
 * answer must name the expected chain and token contract, be block-pinned and
 * verified, holder evidence must be present and valid, gas evidence must be
 * fresh and valid for the expected chain, and thresholds must be valid.
 * Known disqualifiers (zero supply, too few holders) are REJECT; everything
 * missing/unpinned/mismatched/stale is HOLD.
 */
export function decideToken({ supply, holders, gas, expectedChain, expectedToken, minHolders = 1000, maxGasGwei = 500 }) {
  const hold = (reason) => ({ decision: "HOLD", reason });
  if (!supply || supply.signal_status !== "ok") {
    return hold(`on-chain totalSupply() unavailable (${supply?.error || "missing total_supply"})`);
  }
  if (!expectedChain || !expectedToken || !Number.isSafeInteger(minHolders) || minHolders < 0 || !Number.isFinite(maxGasGwei) || maxGasGwei <= 0) {
    return hold("Missing target or invalid thresholds");
  }
  // Identity verification: chain + contract must match the target, by
  // contract address or by symbol depending on what was asked.
  if (expectedChain && String(supply.chain || "").toLowerCase() !== String(expectedChain).toLowerCase()) {
    return hold(`supply evidence chain '${supply.chain ?? "missing"}' does not match target chain '${expectedChain}'`);
  }
  if (expectedToken) {
    if (/^0x[0-9a-fA-F]{40}$/.test(expectedToken)) {
      if (String(supply.token || "").toLowerCase() !== expectedToken.toLowerCase() &&
          String(supply.contract_address || "").toLowerCase() !== expectedToken.toLowerCase()) {
        return hold(`supply evidence contract '${supply.token ?? supply.contract_address ?? "missing"}' does not match target ${expectedToken}`);
      }
    } else {
      const asked = String(expectedToken).trim().toUpperCase();
      if (String(supply.token_symbol || "").toUpperCase() !== asked) {
        return hold(`supply evidence symbol '${supply.token_symbol ?? "missing"}' does not match target '${expectedToken}'`);
      }
    }
  }
  // Strict numeric type — a string-encoded or fractional supply never
  // silently passes a comparison.
  if (typeof supply.total_supply !== "number" || !Number.isFinite(supply.total_supply)) {
    return hold("total_supply missing or not a finite number");
  }
  if (!fresh(supply)) {
    return hold(`supply evidence is stale (as_of=${supply.as_of || "missing"})`);
  }
  if (Number(supply.total_supply) <= 0) {
    return {
      decision: "REJECT",
      reason: `token ${supply.contract_address || supply.token} on ${supply.chain} has zero total supply`,
    };
  }
  if (Number(supply.total_supply) > 1e15) {
    return hold(`total_supply ${supply.total_supply} exceeds the canonical schema range [0, 1e15]`);
  }
  // Pinned + verified: an unpinned supply fallback is not proof for a PASS.
  if (supply.block_pinned !== true || supply.verdict !== "verified") {
    return hold(`supply evidence is not block-pinned verified (verdict=${supply.verdict || "missing"}, pinned=${supply.block_pinned})`);
  }
  if (!holders || holders.signal_status !== "ok" || holders.holders_count == null) {
    return hold(`holder count unavailable (${holders?.error || "missing holders_count"})`);
  }
  if (typeof holders.holders_count !== "number" || !Number.isFinite(holders.holders_count) || holders.holders_count < 0) {
    return hold("holders_count invalid");
  }
  if (!fresh(holders)) {
    return hold(`holder evidence is stale (as_of=${holders.as_of || "missing"})`);
  }
  // Holder proof must be complete: same verified contract on a named chain,
  // integer count — never a different token's crowd or a missing verdict.
  const supplyContract = String(supply.token || supply.contract_address || "").toLowerCase();
  const holderContract = String(holders.token || holders.contract_address || "").toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(supplyContract) || supplyContract !== holderContract || !holders.chain || holders.verdict !== "verified" || !Number.isSafeInteger(holders.holders_count)) {
    return hold("Incomplete holder proof");
  }
  if (String(holders.chain).toLowerCase() !== String(supply.chain || "").toLowerCase()) {
    return hold(`holder evidence chain '${holders.chain}' does not match supply chain '${supply.chain}'`);
  }
  if (Number(holders.holders_count) < minHolders) {
    return {
      decision: "REJECT",
      reason: `holder count ${holders.holders_count} is below minimum decentralization threshold ${minHolders}`,
    };
  }
  if (!gas || gas.signal_status !== "ok") {
    return hold(`gas evidence unavailable (${gas?.error || "no response"})`);
  }
  if (expectedChain && String(gas.chain || "").toLowerCase() !== String(expectedChain).toLowerCase()) {
    return hold(`gas evidence chain '${gas.chain ?? "missing"}' does not match target chain '${expectedChain}'`);
  }
  if (typeof gas.gas_price_gwei !== "number" || !Number.isFinite(gas.gas_price_gwei) || gas.gas_price_gwei < 0) {
    return hold("gas price missing or not a finite number");
  }
  if (!fresh(gas)) {
    return hold(`gas evidence is stale (as_of=${gas.as_of || "missing"})`);
  }
  if (Number(gas.gas_price_gwei) > maxGasGwei) {
    return hold(`${gas.chain} gas ${gas.gas_price_gwei} gwei exceeds ceiling ${maxGasGwei} gwei`);
  }
  return {
    decision: "PASS",
    reason: `${holders.token_symbol || supply.token_symbol || supply.token} on ${supply.chain}: pinned verified total_supply=${supply.total_supply}, holders_count=${holders.holders_count}, gas=${gas.gas_price_gwei} gwei`,
  };
}

// H-06 routing modes: plain HTTP is local_http — never mislabeled as a ranked
// win; telegraph with an explicit pin is telegraph_pinned; only an unpinned
// auto-routed delivery is telegraph_ranked.
function routingMode(opts, miner) {
  if (opts.mode === "direct") return "local_http";
  return miner ? "telegraph_pinned" : "telegraph_ranked";
}

async function createTransport({ mode, baseUrl, miner }) {
  if (mode === "direct") {
    return async (intent, params) => {
      const map = {
        VALIDATOR_PERFORMANCE_VERIFY_GENERAL: "/v1/validator-performance",
        GAS_PRICE_GENERAL: "/v1/gas-price",
        TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL: "/v1/token-supply",
        TOKEN_HOLDER_COUNT_GENERAL: "/v1/token-holders",
      };
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
      const res = await fetch(`${baseUrl}${map[intent]}?${qs}`);
      const data = await res.json();
      return { data, cost_usd: 0, miner_id: null, requested_miner: null, receipt_hash: null, signal_hash: null, routing: "local_http" };
    };
  }
  if (!existsSync(DEFAULT_PURSE)) {
    throw new Error(`telegraph-purse not found at ${DEFAULT_PURSE}; set PURSE_PATH or run with --direct`);
  }
  const purse = await import(pathToFileURL(DEFAULT_PURSE).href);
  const routing = miner ? "telegraph_pinned" : "telegraph_ranked";
  return async (intent, params, why) => {
    const res = await purse.ask({ intent, params, why, miner: miner || undefined, routing });
    const rcpt = res?.receipt || {};
    const raw = res?.result ?? res?.answer ?? res;
    const parsed = typeof raw === "string" ? safeJson(raw) : raw;
    const inner = parsed?.data && typeof parsed.data === "object" ? { ...parsed, ...parsed.data } : parsed;
    const payload = inner && typeof inner === "object" ? inner : { signal_status: "error", error: "no structured evidence" };
    // Missing/unknown cost stays null — never coerced to 0. Only the ACTUAL
    // answering miner id is recorded (never the requested pin), and receipt
    // hash / signal hash stay distinct fields.
    const costNum = rcpt.cost_usd;
    return {
      data: payload,
      cost_usd: typeof costNum === "number" && Number.isFinite(costNum) && costNum >= 0 ? costNum : null,
      miner_id: rcpt.miner_id ?? null,
      requested_miner: miner || null,
      receipt_hash: rcpt.receipt_hash || null,
      signal_hash: rcpt.signal_hash || null,
      routing,
    };
  };
}

function safeJson(s) {
  try { return JSON.parse(s); } catch { return null; }
}

// Total spend across the checks that actually ran. A ran check with unknown
// cost makes the total unknown (null) rather than silently under-reporting;
// a check that never ran contributes nothing.
function sumCosts(...results) {
  const ran = results.filter(Boolean);
  if (ran.some((r) => r.cost_usd == null)) return null;
  return +ran.reduce((a, r) => a + r.cost_usd, 0).toFixed(6);
}

// H-06: a PASS can never be synthesized from mismatched or unknown-cost paid
// evidence. Any paid check whose cost is unknown, or whose actual answering
// miner is not the requested pin, degrades the whole decision to HOLD.
// The registered miner answers under its numeric id; the pin may name the slug.
const MINER_ALIASES = { "plumbline-chain": "6355" };
const canonMiner = (m) => (m == null ? null : MINER_ALIASES[String(m)] ?? String(m));

function evidenceGate(results, requestedMiner) {
  const pin = canonMiner(requestedMiner);
  for (const r of results.filter(Boolean)) {
    if (r.routing && r.routing.startsWith("telegraph")) {
      if (!r.miner_id || !r.receipt_hash || !r.signal_hash) {
        return "Missing paid delivery evidence";
      }
      // Cost must be a known, nonnegative, finite number — never NaN or 0-by-coercion.
      if (r.cost_usd == null || typeof r.cost_usd !== "number" || !Number.isFinite(r.cost_usd) || r.cost_usd < 0) {
        return `paid evidence cost unknown for a check — accounting cannot reconcile, failing closed`;
      }
      // The actual answering miner must be present and identical to the pin.
      if (pin) {
        if (!r.miner_id) {
          return `paid evidence carries no actual miner id for requested pin '${requestedMiner}'`;
        }
        if (canonMiner(r.miner_id) !== pin) {
          return `paid evidence mismatch: requested miner '${requestedMiner}' but '${r.miner_id}' answered`;
        }
      }
      // Receipt and signal hashes must be distinct evidence artifacts.
      if (r.receipt_hash && r.signal_hash && r.receipt_hash === r.signal_hash) {
        return `paid evidence receipt_hash equals signal_hash — not independent evidence`;
      }
    }
  }
  return null;
}

const checkEntry = (intent, r) => ({
  intent,
  miner_id: r.miner_id ?? null,
  requested_miner: r.requested_miner ?? null,
  routing: r.routing ?? null,
  cost_usd: r.cost_usd,
  receipt_hash: r.receipt_hash ?? null,
  signal_hash: r.signal_hash ?? null,
  evidence_sha256: r.data?.evidence_sha256 || null,
  source: r.data?.source || r.data?.ground_truth_source || null,
  status: r.data?.signal_status,
});

export async function runValidatorPreflight(validatorIndex, opts) {
  const call = await createTransport(opts);
  const vRes = await call("VALIDATOR_PERFORMANCE_VERIFY_GENERAL", { validator_index: validatorIndex }, `validator preflight for #${validatorIndex}`);
  const gRes = await call("GAS_PRICE_GENERAL", { chain: "ethereum" }, `ethereum gas check for validator #${validatorIndex} preflight`);
  const verdict = decideValidator({ validator: vRes.data, gas: gRes.data, expectedIndex: validatorIndex, maxGasGwei: opts.maxGasGwei });
  const gated = evidenceGate([vRes, gRes], opts.miner);
  const final = verdict.decision === "PASS" && gated ? { decision: "HOLD", reason: gated } : verdict;
  return {
    kind: "validator_preflight",
    target: { validator_index: validatorIndex, chain: "ethereum" },
    mode: routingMode(opts, opts.miner),
    ...final,
    total_cost_usd: sumCosts(vRes, gRes),
    checks: [checkEntry("VALIDATOR_PERFORMANCE_VERIFY_GENERAL", vRes), checkEntry("GAS_PRICE_GENERAL", gRes)],
  };
}

export async function runTokenPreflight(token, chain, opts) {
  const call = await createTransport(opts);
  const sRes = await call("TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL", { token: `${token} on ${chain}` }, `token supply preflight for ${token} on ${chain}`);
  // TOKEN_HOLDER_COUNT_GENERAL is NOT a declared intent on the registered
  // plumbline-chain miner (#6355) — Telegraph mode may only exercise the 5
  // declared intents, so the holder leg is skipped there and decideToken
  // fails closed to HOLD. --direct still uses the local /v1/token-holders
  // endpoint, which performs no intent purchase.
  const hRes =
    opts.mode === "direct"
      ? await call("TOKEN_HOLDER_COUNT_GENERAL", { token, chain }, `token holder preflight for ${token} on ${chain}`)
      : null;
  const gRes = await call("GAS_PRICE_GENERAL", { chain }, `${chain} gas preflight for ${token}`);
  const verdict = decideToken({
    supply: sRes.data,
    holders: hRes
      ? hRes.data
      : { signal_status: "error", error: "TOKEN_HOLDER_COUNT_GENERAL is not a declared intent on plumbline-chain (#6355); holder check unavailable in telegraph mode" },
    gas: gRes.data,
    expectedChain: chain,
    expectedToken: token,
    minHolders: opts.minHolders,
    maxGasGwei: opts.maxGasGwei,
  });
  const gated = evidenceGate([sRes, hRes, gRes], opts.miner);
  const final = verdict.decision === "PASS" && gated ? { decision: "HOLD", reason: gated } : verdict;
  return {
    kind: "token_preflight",
    target: { token, chain },
    mode: routingMode(opts, opts.miner),
    ...final,
    total_cost_usd: sumCosts(sRes, hRes, gRes),
    checks: [
      checkEntry("TOKEN_TOTAL_SUPPLY_VERIFY_GENERAL", sRes),
      ...(hRes ? [checkEntry("TOKEN_HOLDER_COUNT_GENERAL", hRes)] : []),
      checkEntry("GAS_PRICE_GENERAL", gRes),
    ],
  };
}

function parseArgs(argv) {
  const out = { mode: "direct", baseUrl: DEFAULT_BASE, miner: null, minerSet: false, maxGasGwei: 500, minHolders: 1000, demo: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--telegraph") out.mode = "telegraph";
    else if (a === "--direct") out.mode = "direct";
    else if (a === "--demo") out.demo = true;
    else if (a === "--validator") out.validator = argv[++i];
    else if (a === "--token") out.token = argv[++i];
    else if (a === "--chain") out.chain = argv[++i];
    else if (a === "--miner") { out.miner = argv[++i]; out.minerSet = true; }
    else if (a === "--base-url") out.baseUrl = argv[++i];
    else if (a === "--max-gas-gwei") out.maxGasGwei = Number(argv[++i]);
    else if (a === "--min-holders") out.minHolders = Number(argv[++i]);
  }
  // Registered miner slug defaults to plumbline-chain in direct mode; ranked
  // (telegraph auto-route) mode stays unpinned unless --miner was explicit.
  if (!out.minerSet) out.miner = out.mode === "direct" ? "plumbline-chain" : null;
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = parseArgs(process.argv.slice(2));
  if (args.demo) {
    const results = [
      await runValidatorPreflight(206, args),        // consolidated 0x02 >32 ETH -> PASS
      await runValidatorPreflight(1731581, args),    // slashed zero-balance -> REJECT
      await runTokenPreflight("USDT", "polygon", args), // chain-isolated supply + holders + gas -> PASS
      await runTokenPreflight("FAKE", "solana", args),  // unsupported chain -> HOLD (fail closed)
    ];
    console.log(JSON.stringify({ mode: args.mode, scenarios: results }, null, 2));
  } else if (args.validator != null) {
    console.log(JSON.stringify(await runValidatorPreflight(args.validator, args), null, 2));
  } else if (args.token != null) {
    console.log(JSON.stringify(await runTokenPreflight(args.token, args.chain || "ethereum", args), null, 2));
  } else {
    console.error("Usage: node scripts/preflight.mjs --demo | --validator <index> | --token <sym|0x> --chain <chain> [--direct|--telegraph] [--miner plumbline-chain]");
    process.exit(1);
  }
}
