// token.mjs — exact token supply and multi-source token holder-count verification.
//
// Incumbent failures this module fixes (telegraphprotocol/bounties):
//  - #253: supply miner confuses USDT/USDC and cannot select chains. We key every
//    read by explicit (chain, contract) and scale with exact BigInt arithmetic.
//  - #209: holder-count miner returns ~9.59M for every token. We read Blockscout v2
//    (Ethereum, Base, Polygon, Arbitrum, Optimism) with GeckoTerminal fallback across
//    all 7 chains (including BSC & Avalanche) and Ethplorer fallback on Ethereum,
//    naming the exact source URL and timestamp in every answer.

import { requestSignal, rpcCall, evidenceHash, USER_AGENT } from "./rpc.mjs";
import { resolveChainPhrase } from "./chainphrase.mjs";
import { oneScope, assertNoMalformedAddresses, decline } from "./scope.mjs";

export const RPCS = {
  ethereum: ["https://ethereum-rpc.publicnode.com", "https://rpc.mevblocker.io", "https://eth.drpc.org"],
  base: ["https://base-rpc.publicnode.com", "https://mainnet.base.org"],
  polygon: ["https://polygon-bor-rpc.publicnode.com", "https://polygon.drpc.org"],
  arbitrum: ["https://arbitrum-one-rpc.publicnode.com", "https://arb1.arbitrum.io/rpc"],
  optimism: ["https://optimism-rpc.publicnode.com", "https://mainnet.optimism.io"],
  bsc: ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.binance.org"],
  avalanche: ["https://avalanche-c-chain-rpc.publicnode.com", "https://api.avax.network/ext/bc/C/rpc"],
};

export const BLOCKSCOUT = {
  ethereum: "https://eth.blockscout.com",
  base: "https://base.blockscout.com",
  polygon: "https://polygon.blockscout.com",
  arbitrum: "https://arbitrum.blockscout.com",
  optimism: "https://explorer.optimism.io",
};

const GECKO_NET = {
  ethereum: "eth",
  base: "base",
  polygon: "polygon_pos",
  arbitrum: "arbitrum",
  optimism: "optimism",
  bsc: "bsc",
  avalanche: "avax",
};

// Verified canonical ERC-20 contracts keyed by (chain, symbol).
export const TOKENS = {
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
    AAVE: "0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9",
    STETH: "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84",
    WSTETH: "0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0",
    LDO: "0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32",
    MKR: "0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2",
    CRV: "0xD533a949740bb3306d119CC777fa900bA034cd52",
    ENS: "0xC18360217D8F7Ab5e7c516566761Ea12Ce7F9D72",
    COMP: "0xc00e94Cb662C3520282E6f5717214004A7f26888",
    USDE: "0x4c9EDD5852cd905f086C759E8383e09bff1E68B3",
    PYUSD: "0x6c3ea9036406852006290770BEdFcAbA0e23A0e8",
    CBBTC: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
    POL: "0x455e53CBB86018Ac2B8092FdCd39d8444aFFC3F6",
    MATIC: "0x7D1AfA7B718fb893dB30A3aBc0Cfc608AaCfeBB0",
    EETH: "0x35fA164735182de50811E8e2E824cFb9B6118ac2",
    WEETH: "0xCd5fE23C85820F7B72D0926FC9b05b43E359b7ee",
    CBETH: "0xBe9895146f7AF43049ca1c1AE358B0541Ea49704",
    RETH: "0xae78736Cd615f374D3085123A210448E74Fc6393",
    SUSDE: "0x9D39A5DE30e57443BfF2A8307A4256c8797A3497",
    WLD: "0x163f8C2467924be0ae7B5347228CABF260318753",
    SUSHI: "0x6B3595068778DD592e39A122f4f5a5cF09C90fE2",
    ENA: "0x57e114B691Db790C35207b2e685D4A43181e6061",
    PENDLE: "0x808507121B80c02388fAd14726482e061B8da827",
    ONDO: "0xfAbA6f8e4a5E8Ab82F62fe7C39859FA577269BE3",
    EIGEN: "0xec53bF9167f50cDEB3Ae105f56099aaaB9061F83",
    USDS: "0xdC035D45d973E3EC169d2276DDab16f1e407384F",
    SKY: "0x56072C95FAA701256059aa122697B133aDEd9279",
    GHO: "0x40D16FC0246aD3160Ccc09B8D0D3A2cD28aE6C2f",
    FRAX: "0x853d955aCEf822Db058eb8505911ED77F175b99e",
    LUSD: "0x5f98805A4E8be255a32880FDeC7F6728C6568bA0",
    CRVUSD: "0xf939E0A03FB07F59A73314E73794Be0E57ac1b4E",
    TBTC: "0x18084fbA666a33d37592fA2633fD49a74DD93a88",
  },
  base: {
    USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    DAI: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb",
    WETH: "0x4200000000000000000000000000000000000006",
    CBBTC: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf",
    AERO: "0x940181a94A35A4569E4529A3CDfB74e38FD98631",
    BRETT: "0x532f27101965dd16442E59d40670FaF5eBB142E4",
    WEETH: "0x04C0599Ae5A44757c0af6F9eC3b93da8976c150A",
    CBETH: "0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22",
    VIRTUAL: "0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b",
    DEGEN: "0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed",
  },
  polygon: {
    USDT: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    USDC: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    WETH: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619",
    WBTC: "0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6",
    DAI: "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063",
    LINK: "0x53E0bca35eC356BD5ddDFebbD1Fc0fD03FaBad39",
  },
  arbitrum: {
    USDT: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    WETH: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    WBTC: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f",
    LINK: "0xf97f4df75117a78c1A5a0DBb814Af92458539FB4",
    UNI: "0xFa7F8980b0f1E64A2062791cc3b0871572f1F7f0",
    ARB: "0x912CE59144191C1204E64559FE8253a0e49E6548",
    DAI: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1",
    GMX: "0xfc5A1A6EB076a2C7aD06eD22C90d7E710E35ad0a",
    PENDLE: "0x0c880f6761F1af8d9Aa9C466984b80DAb9a8c9e8",
    WEETH: "0x35751007a407ca6FEFfE80b3cB397736D2cf4dbe",
  },
  optimism: {
    USDT: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
    USDC: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    WETH: "0x4200000000000000000000000000000000000006",
    WBTC: "0x68f180fcCe6836688e9084f035309E29Bf0A2095",
    LINK: "0x350a791Bfc2C21F9Ed5d10980Dad2e2638ffa7f6",
    OP: "0x4200000000000000000000000000000000000042",
    DAI: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1",
    WLD: "0xdC6fF44d5d932Cbd77B52E5612Ba0529DC6226F1",
    VELO: "0x9560e827aF36c94D2Ac33a39bCE1Fe78631088Db",
  },
  bsc: {
    USDT: "0x55d398326f99059fF775485246999027B3197955",
    USDC: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
    WBNB: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
    CAKE: "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82",
    DAI: "0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3",
  },
  avalanche: {
    USDC: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
    USDT: "0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7",
    WAVAX: "0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7",
  },
};

const NAME_TO_SYMBOL = {
  tether: "USDT",
  "tether usd": "USDT",
  "usd coin": "USDC",
  "usd-coin": "USDC",
  "circle usd": "USDC",
  "dai stablecoin": "DAI",
  "wrapped ether": "WETH",
  "wrapped eth": "WETH",
  "wrapped bitcoin": "WBTC",
  "wrapped btc": "WBTC",
  chainlink: "LINK",
  uniswap: "UNI",
  "shiba inu": "SHIB",
  pepe: "PEPE",
  aave: "AAVE",
  "lido staked ether": "STETH",
  "lido staked eth": "STETH",
  "wrapped steth": "WSTETH",
  "lido dao": "LDO",
  maker: "MKR",
  "curve dao": "CRV",
  "curve dao token": "CRV",
  "ethereum name service": "ENS",
  compound: "COMP",
  "ethena usde": "USDE",
  "paypal usd": "PYUSD",
  "coinbase wrapped btc": "CBBTC",
  aerodrome: "AERO",
  "aerodrome finance": "AERO",
  arbitrum: "ARB",
  optimism: "OP",
  pancakeswap: "CAKE",
  "wrapped bnb": "WBNB",
  "wrapped avax": "WAVAX",
  "ether.fi eth": "EETH",
  "etherfi eth": "EETH",
  "ether.fi staked eth": "EETH",
  eeth: "EETH",
  "wrapped eeth": "WEETH",
  "wrapped ether.fi eth": "WEETH",
  weeth: "WEETH",
  "coinbase wrapped staked eth": "CBETH",
  "coinbase staked eth": "CBETH",
  cbeth: "CBETH",
  "rocket pool eth": "RETH",
  reth: "RETH",
  "staked usde": "SUSDE",
  "ethena staked usde": "SUSDE",
  susde: "SUSDE",
  worldcoin: "WLD",
  wld: "WLD",
  sushiswap: "SUSHI",
  sushi: "SUSHI",
  ethena: "ENA",
  ena: "ENA",
  pendle: "PENDLE",
  ondo: "ONDO",
  "ondo finance": "ONDO",
  eigenlayer: "EIGEN",
  eigen: "EIGEN",
  usds: "USDS",
  "sky dollar": "USDS",
  sky: "SKY",
  gho: "GHO",
  "aave gho": "GHO",
  frax: "FRAX",
  "liquity usd": "LUSD",
  lusd: "LUSD",
  crvusd: "CRVUSD",
  "curve usd": "CRVUSD",
  tbtc: "TBTC",
  gmx: "GMX",
  velo: "VELO",
  virtual: "VIRTUAL",
  degen: "DEGEN",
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
};

const CHAIN_PATTERN = /\b(ethereum\s+mainnet|ethereum|eth|mainnet|base\s+mainnet|base|polygon\s+pos|polygon\s+mainnet|polygon|matic|arbitrum\s+one|arbitrum|arb|op\s+mainnet|optimism\s+mainnet|optimism|op|bnb\s+smart\s+chain|binance\s+smart\s+chain|bnb\s+chain|bsc|bnb|avalanche\s+c-chain|avalanche|avax)\b/i;

// Same decoration tolerance as gas.mjs: "Arbitrum One Layer 2", "Base L2",
// "Optimism Layer 2" all resolve; non-EVM names still fail closed.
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

function tokenChainLookup(form) {
  let key = chainLookupKey(form);
  if (!key) return null;
  for (;;) {
    const hyphen = key.replace(/ /g, "-");
    const resolved = RPCS[key] ? key : RPCS[hyphen] ? hyphen : CHAIN_ALIASES[key];
    if (resolved && RPCS[resolved]) return resolved;
    const next = key.replace(CHAIN_SUFFIX_RE, "").trim();
    if (!next || next === key) return null;
    key = next;
  }
}

export function normalizeChain(raw) {
  const r = resolveChainPhrase(raw, tokenChainLookup);
  if (r.status === "ok") return r.chain;
  if (r.status === "conflict") {
    const err = new Error(`conflicting chains '${r.chains.join("' and '")}' in '${raw}' — name exactly one chain`);
    err.http = 400;
    err.conflict = true;
    throw err;
  }
  const err = new Error(`unsupported chain '${raw}'. supported: ${Object.keys(RPCS).join(", ")}`);
  err.http = 400;
  throw err;
}

const UNSUPPORTED_CHAINS = new Set([
  "solana", "sol", "bitcoin", "btc", "sui", "aptos", "tron", "trx", "ton",
  "cosmos", "atom", "near", "cardano", "ada", "xrp", "ripple", "dogecoin",
  "litecoin", "polkadot", "stellar", "algorand", "hedera", "icp", "starknet",
  "fantom", "ftm", "cronos", "zksync", "linea", "scroll", "gnosis", "mantle",
  "celo", "blast", "sei", "berachain", "hyperliquid", "monad", "unichain",
]);

export const AGGREGATE_SCOPE_RE =
  /\b(across\s+all\s+chains|all\s+chains|total\s+across\s+chains|multi[- ]?chain|combined\s+across|aggregate\s+supply|global\s+circulating)\b/i;

/**
 * Throw http 400 when a raw query/token string asks for a cross-chain
 * aggregate supply. Exported so server routes can run the guard BEFORE any
 * query preprocessing strips the aggregate phrase away.
 */
export function assertSingleChainScope(raw) {
  const s = String(raw || "");
  if (AGGREGATE_SCOPE_RE.test(s)) {
    const err = new Error(
      `cross-chain aggregate supply requested ('${s}'); this endpoint verifies one explicit chain contract at a time and does not sum bridged or multi-chain supplies`
    );
    err.http = 400;
    throw err;
  }
}

export function parseTokenRequest(tokenRaw, chainRaw) {
  let raw = String(tokenRaw ?? "").trim();
  const paramChain = chainRaw != null && String(chainRaw).trim() !== "" ? String(chainRaw).trim() : null;

  // This endpoint verifies one explicit (chain, contract) pair at a time; it
  // never sums bridged or multi-chain supplies. An aggregate ask is marked
  // for an honest decline downstream rather than silently scoped.
  const aggregate = AGGREGATE_SCOPE_RE.test(raw) || (paramChain != null && AGGREGATE_SCOPE_RE.test(paramChain));

  // H-03: malformed 0x tokens are rejected BEFORE extraction — never silently
  // truncated into a different contract address.
  assertNoMalformedAddresses(raw);

  // Collect EVERY explicit scope mention — "chain:token", "token on chain",
  // "token (chain)", an embedded chain word — plus the explicit chain
  // parameter. They must all canonicalize to ONE chain; any conflict is a
  // hard 400, never a silent precedence pick.
  const scopeValues = [];
  if (paramChain) scopeValues.push(paramChain);

  // "chain:token" or "chain/token" (e.g. "ethereum:USDC", "base:0x8335...")
  const colon = raw.match(/^([a-zA-Z0-9_-]+)[:/](.+)$/);
  if (colon) {
    const maybeChain = colon[1].toLowerCase();
    if (RPCS[maybeChain] || CHAIN_ALIASES[maybeChain] || UNSUPPORTED_CHAINS.has(maybeChain)) {
      scopeValues.push(maybeChain);
      raw = colon[2].trim();
    }
  }

  // Every "token on <chain>" / "in <chain>" phrase — collect all of them.
  for (const onMatch of raw.matchAll(/\b(?:on|in)\s+([a-zA-Z0-9][a-zA-Z0-9\s-]*?)(?:\s*?[.,?)]|\s+and\b|\s*$)/gi)) {
    const candidate = onMatch[1].trim().toLowerCase();
    if (RPCS[candidate] || CHAIN_ALIASES[candidate] || UNSUPPORTED_CHAINS.has(candidate)) {
      scopeValues.push(candidate);
      raw = raw.replace(onMatch[0], " ").trim();
    }
  }
  // Parenthetical scopes ("USDC (base)").
  for (const paren of raw.matchAll(/\(([^)]+)\)/g)) {
    const candidate = paren[1].trim().toLowerCase();
    if (RPCS[candidate] || CHAIN_ALIASES[candidate] || UNSUPPORTED_CHAINS.has(candidate)) {
      scopeValues.push(candidate);
      raw = raw.replace(paren[0], " ").trim();
    }
  }
  // An embedded chain word counts only when what remains is a token we know
  // on that chain ("Base USDC" yes; "Polygon (POL / ex-MATIC)" no).
  const embedded = raw.match(CHAIN_PATTERN);
  if (embedded && raw.length > embedded[0].length + 2) {
    const rest = raw.replace(embedded[0], " ").trim();
    if (resolveTokenStatic(rest.replace(/^\$/, "").replace(/[?!.,]+$/, "").trim(), normalizeChain(embedded[1]))) {
      scopeValues.push(embedded[1]);
      raw = rest;
    }
  }

  const scoped = oneScope(scopeValues, normalizeChain);
  const chainGiven = scoped != null;
  const network = scoped || "ethereum";

  // Extract 0x address if present anywhere in the string
  const addrMatch = raw.match(/0x[0-9a-fA-F]{40}/);
  if (addrMatch) {
    return { tokenInput: addrMatch[0], chain: network, chainGiven, aggregate };
  }

  // Strip surrounding noise like "$USDC", "(USDC)", "token", punctuation
  const parenSym = raw.match(/\(([A-Za-z0-9.]{2,12})\)/);
  if (parenSym) {
    const sym = parenSym[1].toUpperCase();
    if (TOKENS[network]?.[sym]) return { tokenInput: sym, chain: network, chainGiven, aggregate };
  }
  const cleaned = raw.replace(/^\$/, "").replace(/[?!.,]+$/, "").trim();
  return { tokenInput: cleaned, chain: network, chainGiven, aggregate };
}

export function parseTokenAndChain(tokenRaw, chainRaw) {
  const { tokenInput, chain } = parseTokenRequest(tokenRaw, chainRaw);
  return { tokenInput, chain };
}

export function resolveTokenStatic(tokenInput, chain) {
  const t = String(tokenInput || "").trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(t)) return { address: t, symbol: null };
  const upper = t.toUpperCase().replace(/^\$/, "");
  if (TOKENS[chain]?.[upper]) return { address: TOKENS[chain][upper], symbol: upper };
  const mapped = NAME_TO_SYMBOL[t.toLowerCase()];
  if (mapped && TOKENS[chain]?.[mapped]) return { address: TOKENS[chain][mapped], symbol: mapped };
  // Try scanning words inside a longer label like "Tether USD USDT"
  for (const word of t.split(/[\s(),/-]+/)) {
    const w = word.toUpperCase().replace(/^\$/, "");
    if (w && TOKENS[chain]?.[w]) return { address: TOKENS[chain][w], symbol: w };
  }
  return null;
}

export async function resolveTokenDynamic(tokenInput, chain) {
  const query = String(tokenInput || "").trim();
  if (!query) return null;

  // 1. Blockscout token search (exact symbol/name ranked by holders)
  const bsBase = BLOCKSCOUT[chain];
  if (bsBase) {
    try {
      const res = await fetch(`${bsBase}/api/v2/tokens?q=${encodeURIComponent(query)}`, {
        signal: requestSignal(6000),
        headers: { accept: "application/json", "user-agent": USER_AGENT },
      });
      if (res.ok) {
        const body = await res.json();
        const items = (body.items || []).filter((x) => (x.type || "ERC-20") === "ERC-20" && (x.address_hash || x.address));
        const qLow = query.toLowerCase();
        const exact = items.filter(
          (x) => (x.symbol || "").toLowerCase() === qLow || (x.name || "").toLowerCase() === qLow
        );
        // Best candidate wins by circulating market cap, then holder count —
        // a canonical token with real economic evidence beats same-symbol
        // dust instead of producing a refusal.
        exact.sort((a, b) =>
          Number(b.circulating_market_cap ?? 0) - Number(a.circulating_market_cap ?? 0) ||
          Number(b.holders_count ?? b.holders ?? 0) - Number(a.holders_count ?? a.holders ?? 0)
        );
        if (exact[0]) {
          return {
            address: exact[0].address_hash || exact[0].address,
            symbol: exact[0].symbol || null,
            name: exact[0].name || null,
            holders_count: Number(exact[0].holders_count ?? exact[0].holders ?? 0) || 0,
            circulating_market_cap: Number(exact[0].circulating_market_cap ?? 0) || 0,
          };
        }
      }
    } catch { /* fall through to GeckoTerminal */ }
  }

  // 2. GeckoTerminal pool search (works on all 7 chains including BSC & Avalanche)
  const geckoNet = GECKO_NET[chain];
  if (geckoNet) {
    try {
      const res = await fetch(
        `https://api.geckoterminal.com/api/v2/search/pools?query=${encodeURIComponent(query)}&network=${geckoNet}`,
        { signal: requestSignal(6000), headers: { accept: "application/json", "user-agent": USER_AGENT } }
      );
      if (res.ok) {
        const body = await res.json();
        const prefix = `${geckoNet}_`;
        for (const p of body.data || []) {
          const baseId = p?.relationships?.base_token?.data?.id || "";
          const name = (p?.attributes?.name || "").split("/")[0].trim();
          if (baseId.startsWith(prefix) && name.toLowerCase() === query.toLowerCase()) {
            const addr = baseId.slice(prefix.length);
            if (/^0x[0-9a-fA-F]{40}$/.test(addr)) {
              return { address: addr, symbol: name || null, name: null };
            }
          }
        }
      }
    } catch { /* no match */ }
  }

  return null;
}

const EVM_REVERT_RE = /execution reverted|revert|bad instruction|invalid opcode/i;

/**
 * Probe every supported chain for an ERC-20 contract at `address`.
 * Returns { present, absent, unknown }: a 32-byte totalSupply() word means
 * present; "0x" or an EVM revert means absent; network/timeout/HTTP failure
 * means unknown — never collapse an unreachable RPC into "absent".
 */
async function chainsWithToken(address) {
  const out = { present: [], absent: [], unknown: [] };
  await Promise.all(
    Object.keys(RPCS).map(async (chain) => {
      let sup;
      try {
        sup = await rpcCall(RPCS[chain], "eth_call", [{ to: address, data: "0x18160ddd" }, "latest"], { timeoutMs: 5000 });
      } catch (e) {
        if (EVM_REVERT_RE.test(String(e?.message || e))) out.absent.push(chain);
        else out.unknown.push(chain);
        return;
      }
      if (!/^0x[0-9a-fA-F]{64}$/.test(sup.result)) {
        out.absent.push(chain);
        return;
      }
      const sym = await rpcCall(RPCS[chain], "eth_call", [{ to: address, data: "0x95d89b41" }, "latest"], { timeoutMs: 5000 }).catch(() => null);
      out.present.push({ chain, symbol: decodeAbiString(sym?.result) });
    })
  );
  return out;
}

async function resolveToken(tokenRaw, chainRaw) {
  const { tokenInput, chain, chainGiven, aggregate } = parseTokenRequest(tokenRaw, chainRaw);
  if (aggregate) return { aggregate: true, tokenInput, chain, chainGiven };
  if (/^0x[0-9a-fA-F]{40}$/.test(tokenInput) && !chainGiven) {
    const { present, unknown } = await chainsWithToken(tokenInput);
    const list = present.map((f) => `${f.chain}${f.symbol ? ` (${f.symbol})` : ""}`).join(", ");
    if (present.length === 1 && unknown.length === 0) {
      return { address: tokenInput, symbol: present[0].symbol ?? null, chain: present[0].chain, chainInferred: true };
    }
    if (present.length === 1) {
      throw Object.assign(
        new Error(`${tokenInput} matched ${present[0].chain}, but RPCs for ${unknown.join(", ")} were unreachable; specify chain explicitly`),
        { http: 503 }
      );
    }
    if (present.length > 1) {
      // The same address can be a different token on each chain. Picking one would be a guess.
      throw Object.assign(new Error(`${tokenInput} is a token contract on several chains (${list}) and the request names none; name the chain`), { http: 400 });
    }
    if (unknown.length > 0) {
      throw Object.assign(new Error(`unable to verify ${tokenInput} across all chains; unreachable: ${unknown.join(", ")}`), { http: 503 });
    }
    throw Object.assign(new Error(`no ERC-20 contract at ${tokenInput} on any supported chain (${Object.keys(RPCS).join(", ")})`), { http: 400 });
  }
  // 0.3.5 unscoped default: no chain named is no longer a refusal. Static
  // registry order decides — Ethereum first, then the canonical home chain
  // in priority order — and a static home always beats a dynamic hit.
  if (!chainGiven && !/^0x[0-9a-fA-F]{40}$/.test(tokenInput)) {
    const staticHit = resolveTokenUnscopedStatic(tokenInput);
    if (staticHit) return { ...staticHit, chainInferred: true };
    const dynHit = await resolveTokenAcrossChains(tokenInput);
    if (dynHit) return { ...dynHit, chainInferred: true };
    return null; // unknown token — callers answer with an honest decline
  }
  const hit = resolveTokenStatic(tokenInput, chain) || (await resolveTokenDynamic(tokenInput, chain));
  if (!hit) return null; // honest decline downstream
  return { ...hit, chain, chainInferred: false };
}

// Priority order for the unscoped static default: Ethereum first, then the
// canonical home chains in deployment-significance order.
export const UNSCOPED_CHAIN_PRIORITY = [
  "ethereum", "base", "arbitrum", "optimism", "polygon", "bsc", "avalanche",
];

/**
 * Resolve a bare symbol/name against the static registry without a chain:
 * ethereum first, then the priority order. Returns null when unlisted.
 */
export function resolveTokenUnscopedStatic(tokenInput) {
  const t = String(tokenInput || "").trim();
  if (!t) return null;
  const upper = t.toUpperCase().replace(/^\$/, "");
  const mapped = NAME_TO_SYMBOL[t.toLowerCase()] || null;
  const symbols = [...new Set([upper, mapped].filter(Boolean))];
  // Word scan inside longer labels ("Tether USD USDT") as a last resort.
  for (const word of t.split(/[\s(),/-]+/)) {
    const w = word.toUpperCase().replace(/^\$/, "");
    if (w && !symbols.includes(w)) symbols.push(w);
  }
  for (const chain of [...UNSCOPED_CHAIN_PRIORITY, ...Object.keys(TOKENS).filter((c) => !UNSCOPED_CHAIN_PRIORITY.includes(c))]) {
    for (const sym of symbols) {
      if (TOKENS[chain]?.[sym]) {
        return {
          address: TOKENS[chain][sym],
          symbol: sym,
          chain,
          chainBasis: chain === "ethereum"
            ? "no chain named; canonical Ethereum mainnet contract"
            : `no chain named; ${chain} is the token's canonical home chain`,
        };
      }
    }
  }
  return null;
}

/**
 * Dynamic unscoped resolution: search ethereum, base, arbitrum, optimism and
 * polygon in parallel, keep candidates whose symbol OR name equals the query
 * case-insensitively, and pick the largest circulating market cap, else the
 * largest holder count.
 */
export async function resolveTokenAcrossChains(tokenInput) {
  const query = String(tokenInput || "").trim().toLowerCase();
  if (!query) return null;
  const chains = ["ethereum", "base", "arbitrum", "optimism", "polygon"];
  const hits = await Promise.all(
    chains.map(async (chain) => {
      try {
        const h = await resolveTokenDynamic(tokenInput, chain);
        if (!h) return null;
        const symMatch = (h.symbol || "").toLowerCase() === query;
        const nameMatch = (h.name || "").toLowerCase() === query;
        if (!symMatch && !nameMatch) return null;
        return { ...h, chain };
      } catch {
        return null;
      }
    })
  );
  // Positive economic evidence is required, and a dynamic pick needs real
  // holder distribution: a token with only a handful of holders carries a
  // paper market cap from a thin pool at best, and exact-name copycat
  // clusters are a standard scam pattern — answering as if it were the
  // canonical asset would be a guess. (Static-registry entries are curated
  // and need no such floor.)
  const MIN_DYNAMIC_HOLDERS = 50;
  const candidates = hits.filter(
    (h) => h && ((h.circulating_market_cap || 0) > 0 || (h.holders_count || 0) > 0) && (h.holders_count || 0) >= MIN_DYNAMIC_HOLDERS
  );
  if (!candidates.length) return null;
  candidates.sort((a, b) =>
    (b.circulating_market_cap || 0) - (a.circulating_market_cap || 0) ||
    (b.holders_count || 0) - (a.holders_count || 0)
  );
  const best = candidates[0];
  return {
    ...best,
    chainBasis: `no chain named; largest verified match by circulating market cap / holders across ethereum, base, arbitrum, optimism, polygon`,
  };
}

/**
 * Strict decimals() decode: only a canonical 32-byte word holding 0..36 is
 * accepted. Anything else (short return, malformed hex, huge value) is null —
 * callers must never silently assume 18.
 */
export function parseDecimalsHex(hex) {
  if (typeof hex !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(hex)) return null;
  const n = Number(BigInt(hex));
  return n <= 36 ? n : null;
}

/**
 * Exact decimal rendering of a raw BigInt token amount: never truncates dust
 * (1 wei at 18 decimals -> "0.000000000000000001", never "0").
 */
export function formatExactDecimal(rawBigInt, decimals) {
  const raw = BigInt(rawBigInt);
  const dec = Math.max(0, Math.trunc(Number(decimals) || 0));
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  if (dec === 0) return (neg ? "-" : "") + abs.toString();
  const base = 10n ** BigInt(dec);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(dec, "0").replace(/0+$/, "");
  return (neg ? "-" : "") + whole.toString() + (frac ? `.${frac}` : "");
}

function tokenDeclineAnswers(tokenRaw, chainRaw, kind, tokenInput) {
  const asOf = new Date().toISOString();
  if (kind === "aggregate") {
    return decline({
      answer: `'${String(tokenRaw).trim()}' asks for a cross-chain aggregate supply. This endpoint verifies one explicit chain contract at a time and never sums bridged or multi-chain supplies, so no total supply is returned; ask for a specific chain instead (e.g. 'USDC on ethereum').`,
      token: tokenInput ?? String(tokenRaw ?? "").trim() ?? null,
      chain: null,
      total_supply: null,
      total_supply_exact: null,
      as_of: asOf,
    });
  }
  return decline({
    answer: `Token '${String(tokenRaw).trim()}'${chainRaw ? ` on ${chainRaw}` : ""} could not be verified: it matches no ERC-20 contract in the static registry or dynamic indexer search${chainRaw ? " on that chain" : " on ethereum, base, arbitrum, optimism or polygon"}. No total supply is returned rather than guessing.`,
    token: tokenInput ?? null,
    chain: chainRaw ? String(chainRaw).toLowerCase() : null,
    total_supply: null,
    total_supply_exact: null,
    as_of: asOf,
  });
}

export async function tokenSupply(tokenRaw, chainRaw) {
  const resolved = await resolveToken(tokenRaw, chainRaw);
  if (resolved?.aggregate) return tokenDeclineAnswers(tokenRaw, chainRaw, "aggregate", resolved.tokenInput);
  if (!resolved) return tokenDeclineAnswers(tokenRaw, chainRaw, "unknown", null);
  const { address, symbol: resolvedSym, chain, chainInferred, chainBasis } = resolved;
  const endpoints = RPCS[chain];

  const SUPPLY_DATA = "0x18160ddd"; // totalSupply()
  const DECIMALS_DATA = "0x313ce567"; // decimals()
  const SYMBOL_DATA = "0x95d89b41"; // symbol()
  const needSymbol = !resolvedSym;

  // All reads for one attempt share ONE blockTag — never mix pinned and
  // "latest" state inside a single answer.
  const readSet = (ordered, tag) =>
    Promise.all([
      rpcCall(ordered, "eth_call", [{ to: address, data: SUPPLY_DATA }, tag], { timeoutMs: 8000 }),
      rpcCall(ordered, "eth_call", [{ to: address, data: DECIMALS_DATA }, tag], { timeoutMs: 8000 }),
      needSymbol
        ? rpcCall(ordered, "eth_call", [{ to: address, data: SYMBOL_DATA }, tag], { timeoutMs: 8000 }).catch(() => null)
        : Promise.resolve(null),
    ]).then(([supRes, decRes, symRes]) => ({ supRes, decRes, symRes }));

  const pinAttempt = async () => {
    const blkRes = await rpcCall(endpoints, "eth_blockNumber", [], { timeoutMs: 4000 });
    const tag = blkRes.result;
    lastPinBlock = Number(BigInt(tag)); // remembered even if the pinned read set fails
    const ordered = [blkRes.endpoint, ...endpoints.filter((e) => e !== blkRes.endpoint)];
    const reads = await readSet(ordered, tag);
    return { tag, blockNumber: Number(BigInt(tag)), reads };
  };

  let attempt = null;
  let lastErr = null;
  let lastPinBlock = null;
  // Attempt 1: pin to current head; attempt 2: fresh pin (first may be pruned).
  for (let i = 0; i < 2 && !attempt; i++) {
    try {
      attempt = await pinAttempt();
    } catch (e) {
      lastErr = e;
    }
  }

  let blockPinned = true;
  let blockNumber = null;
  let usedTag = null;
  let reads;
  let attemptedBlock = null;
  if (attempt) {
    ({ tag: usedTag, blockNumber, reads } = attempt);
  } else {
    // Every endpoint failed pinned reads: honest latest-block fallback for the
    // whole set, flagged unpinned with reduced confidence. A pin that
    // succeeded before its read failed is reported as attempted — the field
    // block_number itself MUST be null so nobody replays the wrong block.
    blockPinned = false;
    usedTag = "latest";
    blockNumber = null;
    try {
      reads = await readSet(endpoints, "latest");
    } catch (e) {
      throw lastErr || e;
    }
  }
  const { supRes, decRes, symRes } = reads;

  if (!/^0x[0-9a-fA-F]{64}$/.test(supRes.result)) {
    throw Object.assign(new Error(`no ERC-20 totalSupply() at ${address} on ${chain}; check the chain`), { http: 400 });
  }
  const raw = BigInt(supRes.result);
  const dec = parseDecimalsHex(decRes?.result);
  if (dec === null) {
    throw Object.assign(new Error(`cannot verify ERC-20 decimals() for ${address} on ${chain}`), { http: 502 });
  }
  const symbol = resolvedSym || decodeAbiString(symRes?.result) || null;
  const { num: totalSupplyVal, str: supplyStr } = scaleTokenUnits(raw, dec, 6);
  const asOf = new Date().toISOString();
  const label = symbol ? `${symbol} (${address})` : `token ${address}`;
  const blkNote = blockPinned && blockNumber != null ? ` at block ${blockNumber}` : "";
  const unpinnedNote = blockPinned ? "" : " (unpinned latest block)";

  // Canonical scored-field bound: a value outside [0, 1e15] cannot be a
  // legitimate schema answer — fail unavailable rather than emit it.
  if (!Number.isFinite(totalSupplyVal) || totalSupplyVal < 0 || totalSupplyVal > 1e15) {
    throw Object.assign(
      new Error(`totalSupply ${totalSupplyVal} at ${address} on ${chain} is outside the canonical range [0, 1e15]`),
      { http: 502 }
    );
  }
  const inferNote = chainInferred ? ` (${chainBasis || "no chain named; chain inferred"})` : "";
  const answer = `The total supply of ${label} on ${chain} is ${groupThousands(supplyStr)} ${symbol || "tokens"}${blkNote}${unpinnedNote} (raw ${raw.toString()} with ${dec} decimals), read on-chain with totalSupply()${inferNote}.`;
  const pinnedNote = blockPinned ? `block-pinned at ${usedTag}` : "latest-block fallback (pinned block unavailable on all endpoints)";
  const reason = `Direct on-chain eth_call totalSupply() on ${chain} (${dec} decimals, BigInt scaling, ${pinnedNote}; ${chain} contract only${chainInferred ? `, inferred as the sole supported chain for ${address}` : ""}).`;

  return {
    answer,
    token: address,
    chain,
    total_supply: totalSupplyVal,
    total_supply_raw: raw.toString(),
    total_supply_exact: formatExactDecimal(raw, dec),
    token_symbol: symbol,
    decimals: dec,
    block_number: blockNumber,
    block_pinned: blockPinned,
    attempted_block_number: blockPinned ? null : lastPinBlock,
    as_of: asOf,
    source: supRes.endpoint,
    evidence_sha256: evidenceHash({ chain, address, blockNumber, blockTag: usedTag, totalSupplyHex: supRes.result, decimals: dec, blockPinned }),
    verdict: blockPinned ? "verified" : "unpinned_latest",
    confidence: blockPinned ? 1.0 : 0.9,
    chain_inferred: Boolean(chainInferred),
    chain_basis: chainInferred ? chainBasis || "no chain named; chain inferred" : null,
    reason,
  };
}

export function groupThousands(str) {
  const [whole, frac] = String(str).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac === undefined ? grouped : `${grouped}.${frac}`;
}

export function decodeAbiString(hex) {
  if (!hex || hex === "0x") return null;
  const clean = hex.slice(2);
  try {
    const buf = Buffer.from(clean, "hex");
    if (buf.length === 32) {
      const s = buf.toString("utf8").replace(/\0+$/g, "").trim();
      return s || null;
    }
    if (buf.length >= 64) {
      const offset = Number(BigInt("0x" + clean.slice(0, 64)));
      if (offset < buf.length && offset + 32 <= buf.length) {
        const len = Number(BigInt("0x" + clean.slice(offset * 2, offset * 2 + 64)));
        if (len > 0 && len <= 128 && offset + 32 + len <= buf.length) {
          return buf.subarray(offset + 32, offset + 32 + len).toString("utf8").replace(/\0+$/g, "").trim() || null;
        }
      }
    }
  } catch { /* non-standard */ }
  return null;
}

const UINT256_MAX = (1n << 256n) - 1n;

export function scaleTokenUnits(rawBigInt, decimals, maxFracDigits = 6) {
  const raw = BigInt(rawBigInt);
  if (raw < 0n || raw > UINT256_MAX) {
    throw Object.assign(new Error(`token amount ${raw} is outside the uint256 range`), { http: 502 });
  }
  const dec = Number(decimals);
  if (!Number.isInteger(dec) || dec < 0 || dec > 36) {
    throw Object.assign(new Error(`invalid ERC-20 decimals '${decimals}'`), { http: 502 });
  }
  // The scored number is the EXACT value — never a 6-digit truncation that
  // rounds real dust down to zero.
  const exactStr = formatExactDecimal(raw, dec);
  const num = Number(exactStr);
  if (dec <= 0) return { num, str: raw.toString() };
  const base = 10n ** BigInt(dec);
  const whole = raw / base;
  const rem = raw % base;
  if (rem === 0n) return { num, str: whole.toString() };
  const fracFull = rem.toString().padStart(dec, "0");
  const fracTrimmed = fracFull.slice(0, maxFracDigits).replace(/0+$/, "");
  const display = fracTrimmed ? `${whole}.${fracTrimmed}` : whole.toString();
  // Positive dust must never DISPLAY as empty/zero — fall back to the exact
  // decimal string whenever the compact rendering misrepresents a nonzero
  // remainder as nothing.
  if (Number(display) === 0 || (fracTrimmed === "" && rem > 0n)) {
    return { num, str: exactStr };
  }
  return { num, str: display };
}

async function fetchBlockscoutHolders(chain, address) {
  const base = BLOCKSCOUT[chain];
  if (!base) return null;
  const url = `${base}/api/v2/tokens/${address}`;
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: requestSignal(6000),
      headers: { accept: "application/json", "user-agent": USER_AGENT },
    });
    if (!res.ok) return null;
    const body = await res.json();
    let count = Number(body.holders_count ?? body.holders);
    let sourceUrl = url;
    if (!Number.isFinite(count) || count <= 0) {
      const cUrl = `${base}/api/v2/tokens/${address}/counters`;
      const r2 = await fetch(cUrl, {
        redirect: "follow",
        signal: requestSignal(6000),
        headers: { accept: "application/json", "user-agent": USER_AGENT },
      });
      if (r2.ok) {
        const b2 = await r2.json();
        count = Number(b2.token_holders_count ?? b2.holders_count ?? b2.holders);
        sourceUrl = cUrl;
      }
    }
    if (!Number.isFinite(count) || count < 0) return null;
    return {
      holders_count: Math.trunc(count),
      symbol: body.symbol || null,
      name: body.name || null,
      source: `Blockscout indexer (${sourceUrl})`,
      as_of: new Date().toISOString(),
      raw: body,
    };
  } catch {
    return null;
  }
}

async function fetchGeckoTerminalHolders(chain, address) {
  const net = GECKO_NET[chain];
  if (!net) return null;
  const url = `https://api.geckoterminal.com/api/v2/networks/${net}/tokens/${address.toLowerCase()}/info`;
  try {
    const res = await fetch(url, {
      signal: requestSignal(6000),
      headers: { accept: "application/json", "user-agent": USER_AGENT },
    });
    if (!res.ok) return null;
    const body = await res.json();
    const attrs = body?.data?.attributes || {};
    const count = Number(attrs?.holders?.count);
    if (!Number.isFinite(count) || count < 0) return null;
    return {
      holders_count: Math.trunc(count),
      symbol: attrs.symbol || null,
      name: attrs.name || null,
      source: `GeckoTerminal token index (${url})`,
      as_of: attrs?.holders?.last_updated || new Date().toISOString(),
      raw: body,
    };
  } catch {
    return null;
  }
}

async function fetchEthplorerHolders(chain, address) {
  if (chain !== "ethereum") return null;
  const url = `https://api.ethplorer.io/getTokenInfo/${address}?apiKey=freekey`;
  try {
    const res = await fetch(url, {
      signal: requestSignal(6000),
      headers: { accept: "application/json", "user-agent": USER_AGENT },
    });
    if (!res.ok) return null;
    const body = await res.json();
    const count = Number(body.holdersCount);
    if (!Number.isFinite(count) || count < 0) return null;
    return {
      holders_count: Math.trunc(count),
      symbol: body.symbol || null,
      name: body.name || null,
      source: `Ethplorer indexer (https://api.ethplorer.io/getTokenInfo/${address})`,
      as_of: new Date().toISOString(),
      raw: body,
    };
  } catch {
    return null;
  }
}

export async function tokenHolders(tokenRaw, chainRaw) {
  const resolved = await resolveToken(tokenRaw, chainRaw);
  if (resolved?.aggregate) {
    return decline({
      answer: `'${String(tokenRaw).trim()}' asks for a cross-chain aggregate; holder counts are verified per explicit chain contract, never summed. Ask for a specific chain.`,
      token: null, chain: null, holders_count: null, as_of: new Date().toISOString(),
    });
  }
  if (!resolved) {
    return decline({
      answer: `Token '${String(tokenRaw).trim()}' could not be verified in the static registry or dynamic indexer search. No holder count is returned rather than guessing.`,
      token: null, chain: null, holders_count: null, as_of: new Date().toISOString(),
    });
  }
  const { address, symbol: resolvedSym, name: resolvedName, chain } = resolved;

  const hit =
    (await fetchBlockscoutHolders(chain, address)) ||
    (await fetchGeckoTerminalHolders(chain, address)) ||
    (await fetchEthplorerHolders(chain, address));

  if (!hit) {
    const err = new Error(`holder count unavailable from public indexers for ${address} on ${chain}`);
    err.http = 502;
    throw err;
  }

  const tokenSymbol = hit.symbol || resolvedSym || null;
  const label = tokenSymbol ? `${tokenSymbol} (${address})` : `token ${address}`;
  const providerName = hit.source.split(" (")[0];
  const answer = `${label} on ${chain} has ${hit.holders_count} distinct holder addresses (${providerName}, as of ${hit.as_of}).`;
  const reason = `Transfer-index holder aggregate from ${providerName}; not an EVM opcode.`;

  return {
    answer,
    token: address,
    chain,
    holders_count: hit.holders_count,
    token_symbol: tokenSymbol,
    as_of: hit.as_of,
    source: hit.source,
    evidence_sha256: evidenceHash(hit.raw),
    verdict: "verified",
    confidence: 0.95,
    reason,
  };
}
