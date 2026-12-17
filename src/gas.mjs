// gas.mjs — verified gas prices via multi-RPC quorum + block context + native-token & USD transfer cost.
// Contrast documented in telegraphprotocol/bounties#243: rank-1 gas incumbent answers
// with HTML error pages and still bills the caller.

import { requestSignal, rpcQuorum, rpcCall, evidenceHash, USER_AGENT } from "./rpc.mjs";

export const GAS_CHAINS = {
  ethereum: ["https://ethereum-rpc.publicnode.com", "https://rpc.mevblocker.io", "https://eth.drpc.org"],
  base: ["https://base-rpc.publicnode.com", "https://mainnet.base.org"],
  polygon: ["https://polygon-bor-rpc.publicnode.com", "https://polygon.drpc.org"],
  arbitrum: ["https://arbitrum-one-rpc.publicnode.com", "https://arb1.arbitrum.io/rpc"],
  optimism: ["https://optimism-rpc.publicnode.com", "https://mainnet.optimism.io"],
  bsc: ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.binance.org"],
  avalanche: ["https://avalanche-c-chain-rpc.publicnode.com", "https://api.avax.network/ext/bc/C/rpc"],
  linea: ["https://linea-rpc.publicnode.com", "https://rpc.linea.build"],
  scroll: ["https://scroll-rpc.publicnode.com", "https://rpc.scroll.io"],
  gnosis: ["https://gnosis-rpc.publicnode.com", "https://rpc.gnosischain.com"],
  zksync: ["https://mainnet.era.zksync.io"],
  celo: ["https://forno.celo.org"],
  mantle: ["https://mantle-rpc.publicnode.com", "https://rpc.mantle.xyz"],
  sonic: ["https://sonic-rpc.publicnode.com", "https://rpc.soniclabs.com"],
  sepolia: ["https://ethereum-sepolia-rpc.publicnode.com"],
  "base-sepolia": ["https://base-sepolia-rpc.publicnode.com"],
};

export const CHAIN_META = {
  ethereum: { id: 1, native: "ETH", l2: false, label: "Ethereum" },
  base: { id: 8453, native: "ETH", l2: true, label: "Base" },
  polygon: { id: 137, native: "POL", l2: false, label: "Polygon" },
  arbitrum: { id: 42161, native: "ETH", l2: true, label: "Arbitrum" },
  optimism: { id: 10, native: "ETH", l2: true, label: "Optimism" },
  bsc: { id: 56, native: "BNB", l2: false, label: "BNB Smart Chain" },
  avalanche: { id: 43114, native: "AVAX", l2: false, label: "Avalanche C-Chain" },
  linea: { id: 59144, native: "ETH", l2: true, label: "Linea" },
  scroll: { id: 534352, native: "ETH", l2: true, label: "Scroll" },
  gnosis: { id: 100, native: "DAI", l2: false, label: "Gnosis Chain" },
  zksync: { id: 324, native: "ETH", l2: true, label: "zkSync Era" },
  celo: { id: 42220, native: "CELO", l2: false, label: "Celo" },
  mantle: { id: 5000, native: "MNT", l2: true, label: "Mantle" },
  sonic: { id: 146, native: "S", l2: false, label: "Sonic" },
  sepolia: { id: 11155111, native: "ETH", l2: false, label: "Ethereum Sepolia" },
  "base-sepolia": { id: 84532, native: "ETH", l2: true, label: "Base Sepolia" },
};

const CHAIN_ALIASES = {
  eth: "ethereum",
  mainnet: "ethereum",
  "ethereum mainnet": "ethereum",
  "1": "ethereum",
  "base mainnet": "base",
  "8453": "base",
  matic: "polygon",
  pol: "polygon",
  "polygon pos": "polygon",
  "polygon mainnet": "polygon",
  "137": "polygon",
  arb: "arbitrum",
  "arbitrum one": "arbitrum",
  "42161": "arbitrum",
  op: "optimism",
  "op mainnet": "optimism",
  "optimism mainnet": "optimism",
  "10": "optimism",
  bnb: "bsc",
  binance: "bsc",
  "bnb chain": "bsc",
  "bnb smart chain": "bsc",
  "binance smart chain": "bsc",
  "56": "bsc",
  avax: "avalanche",
  "avalanche c-chain": "avalanche",
  "avalanche c": "avalanche",
  "avalanche c chain": "avalanche",
  "43114": "avalanche",
  "linea mainnet": "linea",
  "59144": "linea",
  "scroll mainnet": "scroll",
  "534352": "scroll",
  "gnosis chain": "gnosis",
  xdai: "gnosis",
  "100": "gnosis",
  "zksync era": "zksync",
  "zksync mainnet": "zksync",
  "324": "zksync",
  "celo mainnet": "celo",
  "42220": "celo",
  "mantle mainnet": "mantle",
  "5000": "mantle",
  "sonic mainnet": "sonic",
  "146": "sonic",
  "ethereum sepolia": "sepolia",
  "11155111": "sepolia",
  "base sepolia": "base-sepolia",
  "84532": "base-sepolia",
};

const WEI_PER_GWEI = 1e9;
const SPOT_TTL_MS = 60_000;
const spotCache = new Map();

// Real-world chain strings carry decoration like "Arbitrum One Layer 2" or
// "Binance Smart Chain Mainnet". Normalize punctuation, then peel trailing
// descriptor words one at a time until a known chain or alias remains.
const CHAIN_SUFFIX_RE = /(?:^|\s+)(?:layer\s*\d+|l\d+|network|chain|mainnet)$/;

function chainLookupKey(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^eip155:/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeGasChain(raw) {
  let key = chainLookupKey(raw);
  for (;;) {
    const hyphen = key.replace(/ /g, "-");
    const resolved = GAS_CHAINS[key] ? key : GAS_CHAINS[hyphen] ? hyphen : CHAIN_ALIASES[key];
    if (resolved && GAS_CHAINS[resolved]) return resolved;
    const next = key.replace(CHAIN_SUFFIX_RE, "").trim();
    if (!next || next === key) break;
    key = next;
  }
  const err = new Error(`unsupported chain '${raw}'. supported: ${Object.keys(GAS_CHAINS).join(", ")}`);
  err.http = 400;
  throw err;
}

/**
 * Honest quorum confidence from the wei samples the RPC peers returned.
 * Agreement means every sample sits within max(25% of the true median,
 * 0.005 gwei) of each other; a lone peer or a wide spread never claims full
 * confidence. The 0.005 gwei floor keeps cheap L2s honest — a 3x spread at
 * 0.02 gwei is disagreement, not noise.
 */
export function computeQuorumConfidence(weiSamples) {
  const sorted = (weiSamples || []).map((v) => BigInt(v)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const n = sorted.length;
  if (n === 0) {
    return { confidence: 0.8, quorum_agreed: false, spread_ratio: 0, median_wei: 0n, sources_responded: 0, sources_agreed: 0 };
  }
  const min = sorted[0];
  const max = sorted[n - 1];
  const mid = Math.floor(n / 2);
  const median = n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2n;
  const diff = max - min;
  const tol = median / 4n > 5_000_000n ? median / 4n : 5_000_000n;
  const spreadRatio = median > 0n ? round6(Number(diff) / Number(median)) : 0;
  const base = { spread_ratio: spreadRatio, median_wei: median, sources_responded: n };
  if (n === 1) return { ...base, confidence: 0.8, quorum_agreed: false, sources_agreed: 0 };
  if (diff <= tol) return { ...base, confidence: 1.0, quorum_agreed: true, sources_agreed: n };
  return { ...base, confidence: 0.85, quorum_agreed: false, sources_agreed: 0 };
}

async function nativeSpotUsd(symbol) {
  const cached = spotCache.get(symbol);
  if (cached && Date.now() - cached.ts < SPOT_TTL_MS) return cached.price;
  try {
    const res = await fetch(`https://api.coinbase.com/v2/prices/${symbol}-USD/spot`, {
      signal: requestSignal(3500),
      headers: { accept: "application/json", "user-agent": USER_AGENT },
    });
    if (!res.ok) return null;
    const body = await res.json();
    const price = Number(body?.data?.amount);
    if (!Number.isFinite(price) || price <= 0) return null;
    spotCache.set(symbol, { price, ts: Date.now() });
    return price;
  } catch {
    return null;
  }
}

export async function gasPrice(chainRaw) {
  const chain = normalizeGasChain(chainRaw);
  const endpoints = GAS_CHAINS[chain];
  const meta = CHAIN_META[chain];

  const [quorumHits, blockRes, feeRes, spotUsd] = await Promise.all([
    rpcQuorum(endpoints, "eth_gasPrice", [], { timeoutMs: 3000, maxPeers: 2 }),
    rpcCall(endpoints, "eth_getBlockByNumber", ["latest", false], { timeoutMs: 3000 }).catch(() => null),
    rpcCall(endpoints, "eth_feeHistory", ["0x4", "latest", [50]], { timeoutMs: 3000 }).catch(() => null),
    nativeSpotUsd(meta.native),
  ]);

  const weiSamples = quorumHits.map((h) => BigInt(h.result)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const quorum = computeQuorumConfidence(weiSamples);
  const medianWei = quorum.median_wei;
  // M-03: derive everything from UNROUNDED wei — a 100-wei price is 1e-7 gwei,
  // never rounded down to a "free" zero. Exact float division of the integer
  // wei count keeps tiny L2 prices visible.
  const gasGwei = Number(medianWei) / 1e9;
  const transferNative = Number(medianWei * 21000n) / 1e18;
  const transferFeeUsd = spotUsd != null ? (Number(medianWei * 21000n) / 1e18) * spotUsd : null;

  const blk = blockRes?.result || null;
  const blockNumber = blk?.number ? Number(BigInt(blk.number)) : null;
  const blockHash = blk?.hash || null;
  const blockBaseFeeGwei = blk?.baseFeePerGas ? Number(BigInt(blk.baseFeePerGas)) / WEI_PER_GWEI : null;

  let baseFeeGwei = blockBaseFeeGwei;
  let priorityFeeGwei = null;
  let maxFeeGwei = null;
  if (feeRes?.result) {
    const baseFees = (feeRes.result.baseFeePerGas || []).map((h) => Number(BigInt(h)) / WEI_PER_GWEI);
    if (baseFeeGwei == null && baseFees.length) baseFeeGwei = baseFees[baseFees.length - 1];
    const prioritySamples = (feeRes.result.reward || []).flat().map((h) => Number(BigInt(h)) / WEI_PER_GWEI);
    if (prioritySamples.length) {
      priorityFeeGwei = prioritySamples.sort((a, b) => a - b)[Math.floor(prioritySamples.length / 2)];
    }
  }
  if (baseFeeGwei != null && priorityFeeGwei != null) {
    maxFeeGwei = baseFeeGwei * 2 + priorityFeeGwei;
  }

  // Canonical scored-field bound: gas outside [0, 100000] gwei cannot be a
  // legitimate schema answer.
  if (!Number.isFinite(gasGwei) || gasGwei < 0 || gasGwei > 100000) {
    throw Object.assign(
      new Error(`median gas price ${gasGwei} gwei on ${chain} is outside the canonical range [0, 100000]`),
      { http: 502 }
    );
  }
  const asOf = new Date().toISOString();
  // The block read is independent of the price samples — approximate context,
  // never the exact observation height.
  const blockClause = blockNumber != null ? ` near block ${blockNumber} (approximate context)` : "";
  const usdClause = transferFeeUsd != null ? `; 21k-gas transfer ~$${transferFeeUsd} USD (${transferNative} ${meta.native})` : "";
  const answer = `Current gas price on ${meta.label} (${chain}): ${gasGwei} gwei${blockClause}${usdClause}.`;

  const feeNote =
    baseFeeGwei != null && (baseFeeGwei > 0 || chain !== "bsc")
      ? `Base fee ${baseFeeGwei} gwei, priority ${priorityFeeGwei != null ? `${priorityFeeGwei} gwei` : "unknown (fee history unavailable)"}.`
      : `Legacy gas pricing (no EIP-1559 burn base fee).`;
  const peerNote =
    quorum.sources_responded <= 1
      ? "single-RPC fallback (only one endpoint answered)"
      : quorum.quorum_agreed
        ? `RPC quorum agreed across ${quorum.sources_agreed} node(s)`
        : `RPC samples disagreed: observed ${round6(Number(weiSamples[0]) / WEI_PER_GWEI)}-${round6(Number(weiSamples[weiSamples.length - 1]) / WEI_PER_GWEI)} gwei across ${quorum.sources_responded} node(s), spread ${quorum.spread_ratio} above tolerance`;
  const reason = `${feeNote} ${peerNote}${meta.l2 ? "; excludes L1 data fee" : ""}. Live transaction fee level, not token price.`;

  return {
    answer,
    chain,
    chain_id: meta.id,
    gas_price_gwei: gasGwei,
    gas_price_wei: medianWei.toString(),
    base_fee_gwei: baseFeeGwei,
    priority_fee_gwei: priorityFeeGwei,
    max_fee_gwei: maxFeeGwei,
    block_number: blockNumber,
    transfer_fee_native: transferNative,
    transfer_fee_usd: transferFeeUsd,
    native_token: meta.native,
    as_of: asOf,
    sources_responded: quorum.sources_responded,
    sources_agreed: quorum.sources_agreed,
    source: quorumHits.map((h) => h.endpoint).join(", "),
    evidence_sha256: evidenceHash({ chain, blockNumber, blockHash, quorum: quorumHits }),
    verdict: "gas_price",
    confidence: quorum.confidence,
    quorum_agreed: quorum.quorum_agreed,
    spread_ratio: quorum.spread_ratio,
    reason,
  };
}

export function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}
function round9(x) {
  return Math.round(x * 1e9) / 1e9;
}
