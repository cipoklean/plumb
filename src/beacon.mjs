// beacon.mjs — exact validator verification straight from beacon-chain ground truth.
//
// Documented incumbent failures this module eliminates (telegraphprotocol/bounties):
//  - #252: incumbent reports validator 206 (314 ETH consolidated, 0x02 credentials)
//    as 32 ETH because it assumes instead of reading effective_balance.
//  - probe evidence: incumbent marks slashed zero-balance validator 1731581 as healthy.
//  - probe evidence: incumbent spuriously rejects high validator indices.

import { restJson, evidenceHash } from "./rpc.mjs";

const BEACON_ENDPOINTS = [
  "https://ethereum-beacon-api.publicnode.com",
  "https://lodestar-mainnet.chainsafe.io",
];

const ETH_ALIASES = new Set(["", "ethereum", "eth", "mainnet", "ethereum mainnet", "beacon", "1"]);
const GWEI_PER_ETH = 1e9;
const FAR_FUTURE = 2n ** 64n - 1n;

export async function validatorPerformance(rawId, { chain = "ethereum" } = {}) {
  const id = String(rawId ?? "").trim().replace(/^#/, "");
  if (!/^\d+$/.test(id) && !/^0x[0-9a-fA-F]{96}$/.test(id)) {
    const err = new Error(`validator_index must be a non-negative integer or 0x pubkey, got: ${rawId}`);
    err.http = 400;
    throw err;
  }
  const chainKey = String(chain || "ethereum").trim().toLowerCase();
  if (!ETH_ALIASES.has(chainKey)) {
    const err = new Error(`only ethereum mainnet beacon validators are served; got chain=${chain}`);
    err.http = 400;
    throw err;
  }

  const [{ json, endpoint, url }, headRes] = await Promise.all([
    restJson(BEACON_ENDPOINTS, `/eth/v1/beacon/states/head/validators/${id}`),
    restJson(BEACON_ENDPOINTS, "/eth/v1/beacon/headers/head", { timeoutMs: 4000 }).catch(() => null),
  ]);

  const d = json.data;
  if (!d) {
    const err = new Error(`validator ${id} does not exist on ethereum mainnet`);
    err.http = 404;
    throw err;
  }

  const v = d.validator || {};
  const balanceGwei = Number(d.balance);
  const effectiveGwei = Number(v.effective_balance);
  const balanceEth = round6(balanceGwei / GWEI_PER_ETH);
  const effectiveEth = round6(effectiveGwei / GWEI_PER_ETH);
  const headSlot = headRes?.json?.data?.header?.message?.slot ? Number(headRes.json.data.header.message.slot) : null;
  const headEpoch = headSlot != null ? Math.floor(headSlot / 32) : null;
  const validatorType =
    typeof v.withdrawal_credentials === "string" && v.withdrawal_credentials.startsWith("0x02")
      ? "consolidated_or_compounding"
      : "regular";
  const asOf = new Date().toISOString();

  const out = {
    validator_index: Number(d.index),
    validator_pubkey: v.pubkey || null,
    chain: "ethereum",
    network: "ethereum",
    status: d.status,
    slashed: Boolean(v.slashed),
    effective_balance: effectiveGwei,
    effective_balance_gwei: effectiveGwei,
    effective_balance_eth: effectiveEth,
    balance_gwei: balanceGwei,
    balance_eth: balanceEth,
    activation_epoch: epochOrNull(v.activation_epoch),
    exit_epoch: epochOrNull(v.exit_epoch),
    withdrawable_epoch: epochOrNull(v.withdrawable_epoch),
    withdrawal_credentials: v.withdrawal_credentials || null,
    validator_type: validatorType,
    head_slot: headSlot,
    head_epoch: headEpoch,
    ground_truth_source: url,
    evidence_sha256: evidenceHash(json),
    as_of: asOf,
    confidence: 1.0,
  };

  const parts = [
    `Validator ${out.validator_index} on ethereum mainnet is ${out.status}`,
    `effective balance ${effectiveGwei} gwei (${effectiveEth} ETH)`,
    `total balance ${balanceGwei} gwei (${balanceEth} ETH)`,
    out.slashed ? "it HAS been slashed" : "it has never been slashed",
  ];
  if (validatorType !== "regular") {
    parts.push("compounding/consolidated 0x02 withdrawal credentials (effective balance can exceed 32 ETH up to 2048 ETH)");
  }
  if (headSlot != null) {
    parts.push(`read at beacon slot ${headSlot} (epoch ${headEpoch}) from ${endpoint} at ${asOf}`);
  } else {
    parts.push(`read directly from ${endpoint} at ${asOf}`);
  }
  out.summary = parts.join("; ") + ".";
  return out;
}

export function epochOrNull(x) {
  if (x == null) return null;
  if (BigInt(String(x)) >= FAR_FUTURE) return null;
  return Number(x);
}

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}
