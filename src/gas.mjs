// gas.mjs — verified gas prices via multi-RPC quorum + native-token USD transfer cost.
// Contrast documented in telegraphprotocol/bounties#243: rank-1 gas incumbent answers
// with HTML error pages and still bills the caller.

import { rpcQuorum, rpcCall, evidenceHash, USER_AGENT } from "./rpc.mjs";

export const GAS_CHAINS = {
  ethereum: ["https://ethereum-rpc.publicnode.com", "https://rpc.mevblocker.io", "https://eth.drpc.org"],
  base: ["https://base-rpc.publicnode.com", "https://mainnet.base.org"],
  polygon: ["https://polygon-bor-rpc.publicnode.com", "https://polygon.drpc.org"],
  arbitrum: ["https://arbitrum-one-rpc.publicnode.com", "https://arb1.arbitrum.io/rpc"],
  optimism: ["https://optimism-rpc.publicnode.com", "https://mainnet.optimism.io"],
  bsc: ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.binance.org"],
  avalanche: ["https://avalanche-c-chain-rpc.publicnode.com", "https://api.avax.network/ext/bc/C/rpc"],
};

const NATIVE_SYMBOL = {
  ethereum: "ETH",
  base: "ETH",
  arbitrum: "ETH",
  optimism: "ETH",
  polygon: "POL",
  bsc: "BNB",
  avalanche: "AVAX",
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
  "43114": "avalanche",
};

const WEI_PER_GWEI = 1e9;
const spotCache = new Map();
const SPOT_TTL_MS = 60_000;

export function normalizeGasChain(raw) {
  const cleaned = String(raw || "").trim().toLowerCase().replace(/^eip155:/, "");
  const key = CHAIN_ALIASES[cleaned] || cleaned;
  if (!GAS_CHAINS[key]) {
    const err = new Error(`unsupported chain '${raw}'. supported: ${Object.keys(GAS_CHAINS).join(", ")}`);
    err.http = 400;
    throw err;
  }
  return key;
}

async function nativeSpotUsd(symbol) {
  const cached = spotCache.get(symbol);
  if (cached && Date.now() - cached.ts < SPOT_TTL_MS) return cached.price;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(`https://api.coinbase.com/v2/prices/${symbol}-USD/spot`, {
      signal: ctrl.signal,
      headers: { accept: "application/json", "user-agent": USER_AGENT },
    });
    clearTimeout(t);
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
  const nativeSym = NATIVE_SYMBOL[chain];

  const [quorumHits, feeRes, spotUsd] = await Promise.all([
    rpcQuorum(endpoints, "eth_gasPrice", [], { timeoutMs: 6000, maxPeers: 2 }),
    rpcCall(endpoints, "eth_feeHistory", ["0x4", "latest", [50]], { timeoutMs: 5000 }).catch(() => null),
    nativeSpotUsd(nativeSym),
  ]);

  const gweiSamples = quorumHits.map((h) => Number(BigInt(h.result)) / WEI_PER_GWEI).sort((a, b) => a - b);
  const medianGwei = gweiSamples[Math.floor(gweiSamples.length / 2)];
  const gasGwei = round6(medianGwei);
  const transferFeeUsd = spotUsd != null ? round6((gasGwei * 21000 * spotUsd) / 1e9) : null;
  const asOf = new Date().toISOString();

  const out = {
    chain,
    network: chain,
    gas_price_gwei: gasGwei,
    transfer_fee_usd: transferFeeUsd,
    native_token: nativeSym,
    native_token_usd: spotUsd,
    as_of: asOf,
    sources_agreed: quorumHits.length,
    ground_truth_source: quorumHits.map((h) => h.endpoint).join(", "),
    evidence_sha256: evidenceHash({ chain, quorum: quorumHits, feeHistory: feeRes?.result || null }),
    confidence: 1.0,
  };

  let eipNote = "";
  if (feeRes?.result) {
    const baseFees = (feeRes.result.baseFeePerGas || []).map((h) => Number(BigInt(h)) / WEI_PER_GWEI);
    const latestBase = baseFees.length ? baseFees[baseFees.length - 1] : null;
    const prioritySamples = (feeRes.result.reward || []).flat().map((h) => Number(BigInt(h)) / WEI_PER_GWEI);
    const medianPriority = prioritySamples.length
      ? prioritySamples.sort((a, b) => a - b)[Math.floor(prioritySamples.length / 2)]
      : null;
    out.eip1559 = {
      base_fee_gwei: latestBase != null ? round6(latestBase) : null,
      median_priority_fee_gwei: medianPriority != null ? round6(medianPriority) : null,
      suggested_max_fee_gwei:
        latestBase != null && medianPriority != null ? round6(latestBase * 2 + medianPriority) : null,
    };
    if (latestBase != null) {
      eipNote = `; base fee ${round6(latestBase)} gwei, median priority fee ${round6(medianPriority ?? 0)} gwei`;
    }
  }

  const usdNote =
    transferFeeUsd != null
      ? ` (21,000-gas transfer approx $${transferFeeUsd} USD at ${nativeSym} $${spotUsd})`
      : "";
  out.summary = `The current gas price on ${chain} is ${gasGwei} gwei${usdNote}${eipNote}; read across ${quorumHits.length} RPC source(s) at ${asOf}.`;
  return out;
}

export function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}
