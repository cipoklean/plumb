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

export function normalizeValidatorId(rawId) {
  const s = String(rawId ?? "").trim().replace(/^#/, "");
  if (/^\d+$/.test(s) || /^0x[0-9a-fA-F]{96}$/.test(s)) return s;
  // The node's request builder has sent an index as 1.731581e+06. That is still index 1731581.
  const n = Number(s);
  if (s !== "" && Number.isInteger(n) && n >= 0 && n <= 1e10) return String(n);
  return null;
}

export async function validatorPerformance(rawId, { chain = "ethereum" } = {}) {
  const id = normalizeValidatorId(rawId);
  if (id === null) {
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
  const wc = v.withdrawal_credentials || null;
  const validatorType =
    typeof wc === "string" && wc.startsWith("0x02")
      ? "consolidated_or_compounding"
      : "regular";
  const execAddr =
    typeof wc === "string" && (wc.startsWith("0x01") || wc.startsWith("0x02")) && wc.length === 66
      ? "0x" + wc.slice(26)
      : null;
  const actEpoch = epochOrNull(v.activation_epoch);
  const exitEpoch = epochOrNull(v.exit_epoch);
  const withEpoch = epochOrNull(v.withdrawable_epoch);
  const asOf = new Date().toISOString();

  const answer = `Validator ${d.index}: status ${d.status}, ${v.slashed ? "slashed yes" : "slashed no"}, effective balance ${effectiveEth} ETH (${effectiveGwei} gwei).`;

  const credNote =
    validatorType !== "regular"
      ? `withdrawal credentials type 0x02 (compounding/consolidated${execAddr ? `, execution address ${execAddr}` : ""})`
      : `withdrawal credentials type ${(wc || "").slice(0, 4)}${execAddr ? ` (execution address ${execAddr})` : ""}`;
  const reason = `Validator ${d.index} on Ethereum mainnet: status ${d.status}, ${v.slashed ? "slashed yes" : "slashed no"}, effective balance ${effectiveEth} ETH (${effectiveGwei} gwei), balance ${balanceEth} ETH (${balanceGwei} gwei), activation epoch ${actEpoch ?? "pending"}, exit epoch ${exitEpoch ?? "none"}, ${credNote}, head slot ${headSlot ?? "head"}.`;

  return {
    answer,
    validator_index: Number(d.index),
    chain: "ethereum",
    status: d.status,
    slashed: Boolean(v.slashed),
    effective_balance: effectiveGwei,
    effective_balance_eth: effectiveEth,
    balance_gwei: balanceGwei,
    balance_eth: balanceEth,
    activation_epoch: actEpoch,
    exit_epoch: exitEpoch,
    withdrawable_epoch: withEpoch,
    withdrawal_credentials_type: (wc || "").slice(0, 4) || null,
    withdrawal_address: execAddr,
    validator_type: validatorType,
    head_slot: headSlot,
    as_of: asOf,
    source: url,
    evidence_sha256: evidenceHash(json),
    verdict: d.status,
    confidence: 1.0,
    reason,
  };
}

export function epochOrNull(x) {
  if (x == null) return null;
  if (BigInt(String(x)) >= FAR_FUTURE) return null;
  return Number(x);
}

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}
