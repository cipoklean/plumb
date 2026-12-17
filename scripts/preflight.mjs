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

export function decideValidator({ validator, gas, maxGasGwei = 50 }) {
  if (!validator || validator.signal_status !== "ok" || validator.effective_balance == null) {
    return {
      decision: "HOLD",
      reason: `validator state unavailable or invalid (${validator?.error || "missing effective_balance"})`,
    };
  }
  if (validator.slashed === true) {
    return {
      decision: "REJECT",
      reason: `validator ${validator.validator_index} has been SLASHED (status=${validator.status}, effective_balance=${validator.effective_balance} gwei)`,
    };
  }
  if (Number(validator.effective_balance) <= 0 || String(validator.status || "").startsWith("withdrawal") || String(validator.status || "").startsWith("exited")) {
    return {
      decision: "REJECT",
      reason: `validator ${validator.validator_index} is inactive/exited (status=${validator.status}, effective_balance=${validator.effective_balance} gwei)`,
    };
  }
  if (gas && gas.signal_status === "ok" && Number(gas.gas_price_gwei) > maxGasGwei) {
    return {
      decision: "HOLD",
      reason: `ethereum gas ${gas.gas_price_gwei} gwei exceeds preflight ceiling ${maxGasGwei} gwei`,
    };
  }
  return {
    decision: "PASS",
    reason: `validator ${validator.validator_index} is ${validator.status} with effective_balance=${validator.effective_balance} gwei (${validator.effective_balance_eth ?? Number(validator.effective_balance) / 1e9} ETH), never slashed` +
      (validator.validator_type === "consolidated_or_compounding" ? " [0x02 consolidated]" : "") +
      (gas?.gas_price_gwei != null ? `, gas=${gas.gas_price_gwei} gwei` : ""),
  };
}

export function decideToken({ supply, holders, gas, minHolders = 1000, maxGasGwei = 500 }) {
  if (!supply || supply.signal_status !== "ok" || supply.total_supply == null) {
    return {
      decision: "HOLD",
      reason: `on-chain totalSupply() unavailable (${supply?.error || "missing total_supply"})`,
    };
  }
  if (Number(supply.total_supply) <= 0) {
    return {
      decision: "REJECT",
      reason: `token ${supply.contract_address || supply.token} on ${supply.chain} has zero total supply`,
    };
  }
  if (!holders || holders.signal_status !== "ok" || holders.holders_count == null) {
    return {
      decision: "HOLD",
      reason: `holder count unavailable (${holders?.error || "missing holders_count"})`,
    };
  }
  if (Number(holders.holders_count) < minHolders) {
    return {
      decision: "REJECT",
      reason: `holder count ${holders.holders_count} is below minimum decentralization threshold ${minHolders}`,
    };
  }
  if (gas && gas.signal_status === "ok" && Number(gas.gas_price_gwei) > maxGasGwei) {
    return {
      decision: "HOLD",
      reason: `${gas.chain} gas ${gas.gas_price_gwei} gwei exceeds ceiling ${maxGasGwei} gwei`,
    };
  }
  return {
    decision: "PASS",
    reason: `${holders.token_symbol || supply.token_symbol || supply.token} on ${supply.chain}: total_supply=${supply.total_supply}, holders_count=${holders.holders_count}` +
      (gas?.gas_price_gwei != null ? `, gas=${gas.gas_price_gwei} gwei` : ""),
  };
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
      return { data, cost_usd: 0, miner_id: "direct", receipt: null, mode: "direct" };
    };
  }
  if (!existsSync(DEFAULT_PURSE)) {
    throw new Error(`telegraph-purse not found at ${DEFAULT_PURSE}; set PURSE_PATH or run with --direct`);
  }
  const purse = await import(pathToFileURL(DEFAULT_PURSE).href);
  return async (intent, params, why) => {
    const res = await purse.ask({ intent, params, why, miner: miner || undefined });
    const rcpt = res?.receipt || {};
    const raw = res?.result ?? res?.answer ?? res;
    const parsed = typeof raw === "string" ? safeJson(raw) : raw;
    const inner = parsed?.data && typeof parsed.data === "object" ? { ...parsed, ...parsed.data } : parsed;
    const payload = inner && typeof inner === "object" ? inner : { signal_status: "ok", answer: String(raw) };
    if (!payload.signal_status && !payload.error) payload.signal_status = "ok";
    // Missing/unknown cost stays null — never coerced to 0. Miner id and
    // receipt record what actually answered, not what was requested.
    const costRaw = rcpt.cost_usd ?? res?.cost_usd;
    return {
      data: payload,
      cost_usd: costRaw == null ? null : Number(costRaw),
      miner_id: rcpt.miner_id ?? res?.miner_id ?? payload.miner_id ?? null,
      receipt: rcpt.receipt_hash || rcpt.signal_hash || res?.receipt_hash || res?.signal_hash || null,
      mode: "telegraph",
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

export async function runValidatorPreflight(validatorIndex, opts) {
  const call = await createTransport(opts);
  const vRes = await call("VALIDATOR_PERFORMANCE_VERIFY_GENERAL", { validator_index: validatorIndex }, `validator preflight for #${validatorIndex}`);
  const gRes = await call("GAS_PRICE_GENERAL", { chain: "ethereum" }, `ethereum gas check for validator #${validatorIndex} preflight`);
  const verdict = decideValidator({ validator: vRes.data, gas: gRes.data, maxGasGwei: opts.maxGasGwei });
  return {
    kind: "validator_preflight",
    target: { validator_index: validatorIndex, chain: "ethereum" },
    ...verdict,
    total_cost_usd: sumCosts(vRes, gRes),
    checks: [
      { intent: "VALIDATOR_PERFORMANCE_VERIFY_GENERAL", miner_id: vRes.miner_id, cost_usd: vRes.cost_usd, receipt: vRes.receipt, evidence_sha256: vRes.data?.evidence_sha256 || null, source: vRes.data?.source || vRes.data?.ground_truth_source || null, status: vRes.data?.signal_status },
      { intent: "GAS_PRICE_GENERAL", miner_id: gRes.miner_id, cost_usd: gRes.cost_usd, receipt: gRes.receipt, evidence_sha256: gRes.data?.evidence_sha256 || null, source: gRes.data?.source || gRes.data?.ground_truth_source || null, status: gRes.data?.signal_status },
    ],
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
    minHolders: opts.minHolders,
    maxGasGwei: opts.maxGasGwei,
  });
  const checkEntry = (intent, r) => ({
    intent,
    miner_id: r.miner_id,
    cost_usd: r.cost_usd,
    receipt: r.receipt,
    evidence_sha256: r.data?.evidence_sha256 || null,
    source: r.data?.source || r.data?.ground_truth_source || null,
    status: r.data?.signal_status,
  });
  return {
    kind: "token_preflight",
    target: { token, chain },
    ...verdict,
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
