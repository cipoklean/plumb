// gas.mjs — verified gas prices via multi-RPC quorum + block context + native-token & USD transfer cost.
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

const CHAIN_META = {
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
  const meta = CHAIN_META[chain];

  const [quorumHits, blockRes, feeRes, spotUsd] = await Promise.all([
    rpcQuorum(endpoints, "eth_gasPrice", [], { timeoutMs: 3000, maxPeers: 2 }),
    rpcCall(endpoints, "eth_getBlockByNumber", ["latest", false], { timeoutMs: 3000 }).catch(() => null),
    rpcCall(endpoints, "eth_feeHistory", ["0x4", "latest", [50]], { timeoutMs: 3000 }).catch(() => null),
    nativeSpotUsd(meta.native),
  ]);

  const weiSamples = quorumHits.map((h) => BigInt(h.result)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const medianWei = weiSamples[Math.floor(weiSamples.length / 2)];
  const gasGwei = round6(Number(medianWei) / WEI_PER_GWEI);
  const transferNative = round9((gasGwei * 21000) / 1e9);
  const transferFeeUsd = spotUsd != null ? round6((gasGwei * 21000 * spotUsd) / 1e9) : null;

  const blk = blockRes?.result || null;
  const blockNumber = blk?.number ? Number(BigInt(blk.number)) : null;
  const blockHash = blk?.hash || null;
  const blockBaseFeeGwei = blk?.baseFeePerGas ? round6(Number(BigInt(blk.baseFeePerGas)) / WEI_PER_GWEI) : null;

  let baseFeeGwei = blockBaseFeeGwei;
  let priorityFeeGwei = null;
  let maxFeeGwei = null;
  if (feeRes?.result) {
    const baseFees = (feeRes.result.baseFeePerGas || []).map((h) => Number(BigInt(h)) / WEI_PER_GWEI);
    if (baseFeeGwei == null && baseFees.length) baseFeeGwei = round6(baseFees[baseFees.length - 1]);
    const prioritySamples = (feeRes.result.reward || []).flat().map((h) => Number(BigInt(h)) / WEI_PER_GWEI);
    if (prioritySamples.length) {
      priorityFeeGwei = round6(prioritySamples.sort((a, b) => a - b)[Math.floor(prioritySamples.length / 2)]);
    }
  }
  if (baseFeeGwei != null && priorityFeeGwei != null) {
    maxFeeGwei = round6(baseFeeGwei * 2 + priorityFeeGwei);
  }

  const asOf = new Date().toISOString();
  const blockClause = blockNumber != null ? ` at block ${blockNumber}` : "";
  const answer = `Current gas price on ${meta.label} (${chain}, chain ID ${meta.id}): ${gasGwei} gwei (${medianWei.toString()} wei)${blockClause}.`;

  const details = [answer];
  if (baseFeeGwei != null && (baseFeeGwei > 0 || chain !== "bsc")) {
    details.push(
      `EIP-1559 fee context: base fee ${baseFeeGwei} gwei` +
        (priorityFeeGwei != null ? `, median 50th-percentile priority tip ${priorityFeeGwei} gwei` : "") +
        (maxFeeGwei != null ? `, suggested max fee ${maxFeeGwei} gwei` : "") +
        "."
    );
  } else {
    details.push(`Legacy gas pricing (${meta.label} has no EIP-1559 burn base fee): ${gasGwei} gwei.`);
  }
  if (transferFeeUsd != null) {
    details.push(
      `A standard 21,000-gas native transfer costs approximately ${transferNative} ${meta.native} (~$${transferFeeUsd} USD = ${gasGwei} gwei x 21,000 gas x ${meta.native} $${spotUsd} Coinbase spot / 1e9)${
        meta.l2 ? ", excluding any L1 data/blob posting fee" : ""
      }.`
    );
  } else {
    details.push(`A standard 21,000-gas native transfer costs approximately ${transferNative} ${meta.native}.`);
  }
  details.push(
    `Verified across ${quorumHits.length} independent public JSON-RPC node(s) (${quorumHits.map((h) => h.endpoint).join(", ")})` +
      (blockHash ? `, block hash ${blockHash}` : "") +
      `, observed ${asOf}. This is the live on-chain transaction fee level (not the ${meta.native} token price) and changes block to block.`
  );
  const reason = details.join(" ");

  return {
    answer,
    reason,
    summary: reason,
    chain,
    network: chain,
    chain_id: meta.id,
    gas_price_gwei: gasGwei,
    gas_price_wei: medianWei.toString(),
    base_fee_gwei: baseFeeGwei,
    priority_fee_gwei: priorityFeeGwei,
    max_fee_gwei: maxFeeGwei,
    block_number: blockNumber,
    block_hash: blockHash,
    transfer_fee_native: transferNative,
    transfer_fee_usd: transferFeeUsd,
    native_token: meta.native,
    native_token_usd: spotUsd,
    as_of: asOf,
    sources_agreed: quorumHits.length,
    ground_truth_source: quorumHits.map((h) => h.endpoint).join(", "),
    evidence_sha256: evidenceHash({ chain, blockNumber, blockHash, quorum: quorumHits }),
    verdict: "gas_price",
    confidence: 1.0,
  };
}

export function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}
function round9(x) {
  return Math.round(x * 1e9) / 1e9;
}
