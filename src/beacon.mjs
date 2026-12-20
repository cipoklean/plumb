// beacon.mjs — exact validator verification straight from beacon-chain ground truth.
//
// Documented incumbent failures this module eliminates (telegraphprotocol/bounties):
//  - #252: incumbent reports validator 206 (314 ETH consolidated, 0x02 credentials)
//    as 32 ETH because it assumes instead of reading effective_balance.
//  - probe evidence: incumbent marks slashed zero-balance validator 1731581 as healthy.
//  - probe evidence: incumbent spuriously rejects high validator indices.

import { restJson, evidenceHash, requestSignal, USER_AGENT } from "./rpc.mjs";
import { decline } from "./scope.mjs";

const BEACON_ENDPOINTS = [
  "https://ethereum-beacon-api.publicnode.com",
  "https://lodestar-mainnet.chainsafe.io",
];

const ETH_ALIASES = new Set(["", "ethereum", "eth", "mainnet", "ethereum mainnet", "beacon", "1"]);
const GWEI_PER_ETH = 1e9;
const FAR_FUTURE = 2n ** 64n - 1n;

export function normalizeValidatorId(rawId) {
  const s = String(rawId ?? "").trim().replace(/^#/, "");
  if (/^0x[0-9a-fA-F]{96}$/.test(s)) return s.toLowerCase(); // pubkeys preserved verbatim (lowercased hex)
  // Indices are bounded by the schema maximum 1,000,000,000 — enforced AFTER
  // all numeric normalizations (incl. scientific notation like 1.731581e+06,
  // which the node's request builder has sent for index 1731581).
  // Decimal digits, or DECIMAL scientific notation only — never hex strings
  // ("0x123" is not an index) or arbitrary numeric junk.
  if (/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) {
    const n = Number(s);
    if (Number.isInteger(n) && n >= 0 && n <= 1e9) return String(n);
    return null;
  }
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

  // 0.3.8 (rework): the hot path is byte-for-byte the pre-0.3.8 one — the
  // uniform-404 probe runs only after the shared fetcher throws.
  const validatorPath = `/eth/v1/beacon/states/head/validators/${id}`;
  const probeUniform404 = async (known = new Map()) => {
    let notFound = [...known.values()].filter((s) => s === 404).length;
    for (const base of BEACON_ENDPOINTS) {
      if (known.has(base)) continue;
      try {
        const res = await fetch(base + validatorPath, {
          redirect: "follow",
          signal: requestSignal(8000),
          headers: { accept: "application/json", "user-agent": USER_AGENT },
        });
        if (res.status === 404) { notFound++; continue; }
        // a non-404 can be transient rate limiting from the restJson attempt
        // that just hit the same endpoint — retry once after a short pause
        await new Promise((r) => setTimeout(r, 2500));
        try {
          const retry = await fetch(base + validatorPath, {
            redirect: "follow",
            signal: requestSignal(8000),
            headers: { accept: "application/json", "user-agent": USER_AGENT },
          });
          if (retry.status === 404) notFound++;
        } catch { /* still not a 404 */ }
      } catch { /* transport failure is not a 404 */ }
    }
    return notFound === BEACON_ENDPOINTS.length;
  };

  const validatorPromise = (async () => {
    try {
      return await restJson(BEACON_ENDPOINTS, validatorPath);
    } catch (e) {
      // The original attempt already tells us what most endpoints answered;
      // only probe the ones whose status is unknown (transport failures) so
      // the decline check never re-hits endpoints that just served us a 404.
      const known = new Map((e.attempts || []).map((a) => [a.endpoint, a.status]));
      if (BEACON_ENDPOINTS.every((b) => known.get(b) === 404)) return { notFound: true };
      const unknown = BEACON_ENDPOINTS.filter((b) => !known.has(b));
      if (unknown.length === 0) throw e; // every endpoint answered, but not uniformly 404
      if (await probeUniform404(known)) return { notFound: true };
      throw e;
    }
  })();

  const [validatorRes, headRes] = await Promise.all([
    validatorPromise,
    restJson(BEACON_ENDPOINTS, "/eth/v1/beacon/headers/head", { timeoutMs: 4000 }).catch(() => null),
  ]);

  if (validatorRes.notFound) {
    const asked = String(rawId ?? id).trim();
    const isPubkey = /^0x[0-9a-fA-F]{96}$/.test(id);
    return decline({
      answer: `Validator ${asked} was not found in the Ethereum beacon state: no validator has that ${isPubkey ? "public key" : "index"}. Effective balance is unknown (null), not zero.`,
      validator_index: isPubkey ? id : Number(id),
      chain: "ethereum",
      status_detail: "not_found",
      slashed: null,
      effective_balance: null,
      effective_balance_eth: null,
      as_of: new Date().toISOString(),
      reason: `Beacon API ${validatorPath} returned HTTP 404 from all ${BEACON_ENDPOINTS.length} endpoints (${BEACON_ENDPOINTS.join(", ")}); a uniform 404 means the validator index or pubkey does not exist on ethereum mainnet.`,
    });
  }
  const { json, endpoint, url } = validatorRes;

  const d = json.data;
  if (!d) {
    const err = new Error(`validator ${id} does not exist on ethereum mainnet`);
    err.http = 404;
    throw err;
  }

  const v = d.validator || {};
  // Identity check: the beacon node must answer for the validator we asked
  // about — never trust a mismatched record.
  const askedPubkey = /^0x[0-9a-fA-F]{96}$/.test(id);
  if (askedPubkey) {
    if (String(v.pubkey || "").toLowerCase() !== id.toLowerCase()) {
      throw Object.assign(new Error(`beacon response pubkey ${v.pubkey} does not match requested ${id}`), { http: 502 });
    }
  } else if (String(d.index) !== String(Number(id))) {
    throw Object.assign(new Error(`beacon response index ${d.index} does not match requested validator ${id}`), { http: 502 });
  }
  if (!((typeof d.index === "string" && /^\d+$/.test(d.index)) || typeof d.index === "number") ||
      !Number.isSafeInteger(Number(d.index)) || Number(d.index) < 0 || Number(d.index) > 1e9) {
    throw Object.assign(new Error(`invalid validator index '${d.index}' in beacon response`), { http: 502 });
  }
  // Canonical numeric validation: real unsigned-integer shapes only — digit
  // strings or integers, never floats/fractions/blank/null — checked BEFORE
  // any coercion builds a scored field.
  const unsigned = (x) =>
    ((typeof x === "string" && /^\d+$/.test(x)) || typeof x === "number") &&
    Number.isSafeInteger(Number(x)) &&
    Number(x) >= 0;
  if (!unsigned(d.balance)) {
    throw Object.assign(new Error(`invalid balance '${d.balance}' in beacon response`), { http: 502 });
  }
  if (!unsigned(v.effective_balance) || Number(v.effective_balance) > 2.1e12) {
    throw Object.assign(new Error(`effective_balance ${v.effective_balance} outside canonical range [0, 2100000000000]`), { http: 502 });
  }
  const balanceGwei = Number(d.balance);
  const effectiveGwei = Number(v.effective_balance);
  if (typeof v.slashed !== "boolean" || typeof d.status !== "string" || !d.status) {
    throw Object.assign(new Error("beacon response missing slashed/status fields"), { http: 502 });
  }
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
  const reason = `Validator ${d.index} on Ethereum mainnet: status ${d.status}, ${v.slashed ? "slashed yes" : "slashed no"}, effective balance ${effectiveEth} ETH (${effectiveGwei} gwei), balance ${balanceEth} ETH (${balanceGwei} gwei), activation epoch ${actEpoch ?? "pending"}, exit epoch ${exitEpoch ?? "none"}, ${credNote}, head slot ${headSlot != null ? `${headSlot} (approximate — independently fetched head)` : "head"}.`;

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
    head_slot_approximate: true,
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
