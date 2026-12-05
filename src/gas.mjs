// gas.mjs — correct gas prices via direct RPC reads. Nothing else.
// Contrast documented in telegraphprotocol/bounties#243: the rank-1 incumbent
// answers this intent with HTML pages and still gets billed.

import { rpcCall } from "./rpc.mjs";

const CHAINS = {
  ethereum: ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com"],
  base: ["https://base-rpc.publicnode.com"],
  polygon: ["https://polygon-bor-rpc.publicnode.com"],
  arbitrum: ["https://arbitrum-one-rpc.publicnode.com"],
  optimism: ["https://optimism-rpc.publicnode.com"],
  bsc: ["https://bsc-rpc.publicnode.com"],
  avalanche: ["https://avalanche-c-chain-rpc.publicnode.com"],
};
const ALIASES = {
  eth: "ethereum", mainnet: "ethereum", "ethereum mainnet": "ethereum",
  matic: "polygon", arb: "arbitrum", "arbitrum one": "arbitrum", op: "optimism", bnb: "bsc", binance: "bsc", avax: "avalanche",
};

const WEI_PER_GWEI = 1e9;

export async function gasPrice(networkRaw) {
  const key = ALIASES[String(networkRaw || "").toLowerCase()] || String(networkRaw || "").toLowerCase();
  const endpoints = CHAINS[key];
  if (!endpoints) {
    const err = new Error(`unsupported network '${networkRaw}'. supported: ${Object.keys(CHAINS).join(", ")}`);
    err.http = 400;
    throw err;
  }

  const [gasRes, feeRes] = await Promise.all([
    rpcCall(endpoints, "eth_gasPrice"),
    rpcCall(endpoints, "eth_feeHistory", ["0x4", "latest", [50]]).catch(() => null),
  ]);

  const gasWei = BigInt(gasRes.result);
  const gasGwei = Number(gasWei) / WEI_PER_GWEI;

  const out = {
    network: key,
    gas_price_gwei: round4(gasGwei),
    answer_gwei: round4(gasGwei),
    as_of: new Date().toISOString(),
    ground_truth_source: gasRes.endpoint,
    confidence: 1.0,
  };

  if (feeRes?.result) {
    const baseFees = (feeRes.result.baseFeePerGas || []).map((h) => Number(BigInt(h)) / WEI_PER_GWEI);
    const latestBase = baseFees.length ? baseFees[baseFees.length - 1] : null;
    const prioritySamples = (feeRes.result.reward || []).flat().map((h) => Number(BigInt(h)) / WEI_PER_GWEI);
    const medianPriority = prioritySamples.length
      ? prioritySamples.sort((a, b) => a - b)[Math.floor(prioritySamples.length / 2)]
      : null;
    out.eip1559 = {
      base_fee_gwei: latestBase != null ? round4(latestBase) : null,
      median_priority_fee_gwei: medianPriority != null ? round4(medianPriority) : null,
      suggested_max_fee_gwei:
        latestBase != null && medianPriority != null ? round4(latestBase * 2 + medianPriority) : null,
    };
    out.summary = `The current gas price on ${key} is ${out.gas_price_gwei} gwei.`;
    if (latestBase != null) {
      out.summary += ` (Breakdown: base fee ${round4(latestBase)} gwei plus median priority fee ${round4(medianPriority)} gwei; read ${out.as_of} UTC.)`;
    }
  } else {
    out.summary = `The current gas price on ${key} is ${out.gas_price_gwei} gwei (read ${out.as_of} UTC).`;
  }
  return out;
}

function round4(x) {
  return Math.round(x * 1e4) / 1e4;
}
