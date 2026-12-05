// token.mjs — exact token supply and holder-count verification.
//
// Incumbent failures this exists to fix (telegraphprotocol/bounties):
//  - #253: a supply miner answers a USDT question with USDC's supply and cannot
//    select chains. Correct supply is one exact totalSupply() read on the right
//    contract on the right chain — so we key everything by (chain, contract).
//  - #209: a holder-count miner answers ~9.59M for literally every token.
//    Holder counts are indexer data — there is no chain opcode for them — so we
//    read them from Blockscout and SAY so. Evidence-class honesty is the product.

import { rpcCall } from "./rpc.mjs";

const RPCS = {
  ethereum: ["https://ethereum-rpc.publicnode.com", "https://eth.drpc.org"],
  base: ["https://base-rpc.publicnode.com"],
  polygon: ["https://polygon-bor-rpc.publicnode.com"],
  arbitrum: ["https://arbitrum-one-rpc.publicnode.com"],
  optimism: ["https://optimism-rpc.publicnode.com"],
  bsc: ["https://bsc-rpc.publicnode.com"],
  avalanche: ["avalanche-c-chain-rpc.publicnode.com".replace(/^/,"https://")],
};
const BLOCKSCOUT = {
  ethereum: "https://eth.blockscout.com",
  base: "https://base.blockscout.com",
  polygon: "https://polygon.blockscout.com",
  arbitrum: "https://arbitrum.blockscout.com",
  optimism: "https://optimism.blockscout.com",
  bsc: "https://bsc.blockscout.com",
  avalanche: "https://avalanche.blockscout.com",
};
// Canonical well-known tokens per chain. The multi-chain table IS the fix for #253:
// the same symbol is a different contract on every chain, and confusing them is
// exactly the incumbent failure.
const TOKENS = {
  ethereum: {
    USDT: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    USDC: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    DAI: "0x6B175474E89094C44Da98b954EedeAC495271d0F",
    WETH: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    WBTC: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
    LINK: "0x514910771AF9Ca656af840dff83E8264EcF986CA",
    UNI: "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984",
    SHIB: "0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE",
    PEPE: "0x6982508145454Ce325dDbE47a25d4ec3d2311933",
  },
  base: {
    USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    DAI: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
    WETH: "0x4200000000000000000000000000000000000006",
  },
  polygon: {
    "USDT": "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    "USDC": "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    WETH: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619",
    WBTC: "0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6",
  },
  arbitrum: {
    USDT: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    WETH: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    WBTC: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f",
    LINK: "0xf97f4df75117a78c1A5a0DBb814Af92458539FB4",
    UNI: "0xFa7F8980b0f1E64A2062791cc3b0871572f1F7f0",
  },
  optimism: {
    USDT: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
    USDC: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    WETH: "0x4200000000000000000000000000000000000006",
    WBTC: "0x68f180fcCe6836688e9084f035309E29Bf0A2095",
    LINK: "0x350a791Bfc2C21F9Ed5d10980Dad2e2638ffa7f6",
  },
};
const ALIASES = { eth: "ethereum", mainnet: "ethereum", matic: "polygon", arb: "arbitrum", op: "optimism" };

function normNetwork(raw) {
  const k = ALIASES[String(raw || "").toLowerCase()] || String(raw || "").toLowerCase();
  if (!RPCS[k]) {
    const err = new Error(`unsupported network '${raw}'. supported: ${Object.keys(RPCS).join(", ")}`);
    err.http = 400; throw err;
  }
  return k;
}

export function resolveToken(tokenRaw, network) {
  const t = String(tokenRaw || "").trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(t)) return { address: t, symbol: null };
  const sym = t.toUpperCase().replace(/^\$/, "");
  const addr = TOKENS[network]?.[sym];
  if (!addr) {
    const known = Object.keys(TOKENS[network] || {});
    const err = new Error(
      known.length
        ? `unknown token '${t}' on ${network}; known symbols: ${known.join(", ")} — or pass the 0x contract address directly`
        : `no symbol table on ${network} — pass the 0x contract address directly`
    );
    err.http = 400; throw err;
  }
  return { address: addr, symbol: sym };
}

async function erc20(endpoints, address, selector) {
  const { result } = await rpcCall(endpoints, "eth_call", [{ to: address, data: selector }, "latest"]);
  return BigInt(result);
}

export async function tokenSupply(tokenRaw, networkRaw) {
  const network = normNetwork(networkRaw);
  const { address, symbol } = resolveToken(tokenRaw, network);
  const [raw, decimals] = await Promise.all([
    erc20(RPCS[network], address, "0x18160ddd"),           // totalSupply()
    erc20(RPCS[network], address, "0x313ce567").catch(() => 18n), // decimals()
  ]);
  const dec = Number(decimals);
  const human = Number(raw) / 10 ** dec;
  const label = symbol || `token ${address}`;
  return {
    token: symbol || null,
    contract_address: address,
    network,
    total_supply: human,
    answer: human,
    decimals: dec,
    ground_truth_source: `direct totalSupply() read on ${network}`,
    as_of: new Date().toISOString(),
    confidence: 1.0,
    summary: `The total supply of ${label} on ${network} is ${String(Math.round(human * 100) / 100)} ${symbol || "tokens"}. (Exact totalSupply() contract read at ${new Date().toISOString()} UTC.)`,
  };
}

export async function tokenHolders(tokenRaw, networkRaw) {
  const network = normNetwork(networkRaw);
  const { address, symbol } = resolveToken(tokenRaw, network);
  const base = BLOCKSCOUT[network];
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  const res = await fetch(`${base}/api/v2/tokens/${address}/counters`, { signal: ctrl.signal, headers: { "user-agent": "plumbline-miner/0.1 (correctness verification; contact via github cipoklean/plumb)" } });
  clearTimeout(t);
  if (!res.ok) {
    const err = new Error(`indexer returned HTTP ${res.status} for ${address} on ${network}`);
    err.http = 502; throw err;
  }
  const body = await res.json();
  const holders = Number(body.token_holders_count ?? body.holders_count ?? body.holders);
  if (!Number.isFinite(holders)) {
    const err = new Error(`indexer response had no holder count for ${address} on ${network}`);
    err.http = 502; throw err;
  }
  const label = symbol || `token ${address}`;
  return {
    token: symbol || null,
    contract_address: address,
    network,
    holder_count: holders,
    answer: holders,
    ground_truth_source: `Blockscout indexer (${base}) — holder counts are index data, not a chain opcode; the source is named so you can verify it`,
    as_of: new Date().toISOString(),
    confidence: 0.95,
    summary: `${label} on ${network} has ${String(holders)} holders. (Blockscout indexer count, read at ${new Date().toISOString()} UTC.)`,
  };
}
