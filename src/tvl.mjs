// tvl.mjs — DeFi TVL lookups (TVL_LOOKUP_GENERAL).
//
// Zero dependencies, three cases:
//  A. token contract → summed DEX pool liquidity (DexScreener + GeckoTerminal)
//  B. chain name     → DefiLlama /v2/chains TVL
//  C. protocol name  → DefiLlama /protocols + /protocol/{slug}, honoring the
//     parentProtocol aggregate so "Aave" returns all versions combined while
//     "Aave V3" returns that deployment only.

import { requestSignal, evidenceHash, USER_AGENT, RpcError } from "./rpc.mjs";
import { assertNoMalformedAddresses } from "./scope.mjs";

const LLAMA_CHAINS_URL = "https://api.llama.fi/v2/chains";
const LLAMA_PROTOCOLS_URL = "https://api.llama.fi/protocols";
const LLAMA_PROTOCOL_URL = "https://api.llama.fi/protocol/";
const DEXSCREENER_TOKEN_URL = "https://api.dexscreener.com/latest/dex/tokens/";
const GECKO_POOLS_URL = "https://api.geckoterminal.com/api/v2/networks/";

const CACHE_TTL_MS = 60_000;
const CACHE_MAX = 200;
const cache = new Map(); // insertion-ordered; oldest evicted at CACHE_MAX

async function cachedJson(url, { timeoutMs = 15000 } = {}) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return { data: hit.data, cacheAgeSec: Math.max(0, Math.round((Date.now() - hit.ts) / 1000)) };
  }
  const res = await fetch(url, {
    signal: requestSignal(timeoutMs),
    headers: { accept: "application/json", "user-agent": USER_AGENT },
  });
  if (!res.ok) throw new RpcError(`HTTP ${res.status} from ${url}`);
  const data = await res.json();
  cache.delete(url);
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(url, { ts: Date.now(), data });
  return { data, cacheAgeSec: 0 };
}

const round2 = (n) => Math.round(n * 100) / 100;

// Test seam: the module-level response cache is otherwise invisible to unit tests.
export function resetTvlCache() {
  cache.clear();
}

// B-04 strict amount validator: missing, null, empty-string, negative and
// nonfinite values are REJECTED before conversion — never coerced into a
// confident zero. Genuine numeric zero passes.
const validAmount = (v) =>
  (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) &&
  Number.isFinite(Number(v)) &&
  Number(v) >= 0;

// Canonical scored-field bound for TVL answers.
const validTvl = (v) => validAmount(v) && Number(v) <= 1e13;

function unavailable(msg) {
  return Object.assign(new Error(msg), { http: 502, status: "unavailable" });
}

// ---------------------------------------------------------------------------
// Chain canonicalization — one map serves query parsing, DefiLlama chain
// matching (/v2/chains names like "OP Mainnet"/"BSC") and currentChainTvls keys.
// ---------------------------------------------------------------------------

const TVL_CHAIN_CANON = {
  eth: "ethereum", ethereum: "ethereum", "ethereum mainnet": "ethereum", "1": "ethereum",
  base: "base", "base mainnet": "base", "8453": "base",
  arbitrum: "arbitrum", arb: "arbitrum", "arbitrum one": "arbitrum", "42161": "arbitrum",
  optimism: "optimism", op: "optimism", "op mainnet": "optimism", "optimism mainnet": "optimism", "10": "optimism",
  polygon: "polygon", matic: "polygon", pol: "polygon", "polygon pos": "polygon", "137": "polygon",
  bsc: "bsc", bnb: "bsc", binance: "bsc", "bnb chain": "bsc", "bnb smart chain": "bsc",
  "binance smart chain": "bsc", "56": "bsc",
  avalanche: "avalanche", avax: "avalanche", "avalanche c": "avalanche", "avalanche c-chain": "avalanche",
  "avalanche c chain": "avalanche", "43114": "avalanche",
  solana: "solana", sol: "solana",
  tron: "tron", trx: "tron",
  sui: "sui", bitcoin: "bitcoin", btc: "bitcoin",
  linea: "linea", scroll: "scroll", gnosis: "gnosis", xdai: "gnosis", celo: "celo",
  mantle: "mantle", sonic: "sonic", blast: "blast", berachain: "berachain",
  hyperevm: "hyperevm", hyperliquid: "hyperevm", "hyperliquid l1": "hyperevm",
  unichain: "unichain", ton: "ton", toncoin: "ton", cosmos: "cosmos", atom: "cosmos",
  near: "near", aptos: "aptos", cardano: "cardano", ada: "cardano", starknet: "starknet",
  fantom: "fantom", ftm: "fantom", cronos: "cronos", zksync: "zksync", "zksync era": "zksync",
  metis: "metis", mode: "mode", worldchain: "worldchain", abstract: "abstract", ink: "ink",
  soneium: "soneium", katana: "katana", corn: "corn",
};

const TVL_CHAIN_SUFFIX_RE = /(?:^|\s+)(?:layer\s*\d+|l\d+|network|chain|mainnet)$/;

function canonChain(raw) {
  let key = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^eip155:/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (;;) {
    if (TVL_CHAIN_CANON[key]) return TVL_CHAIN_CANON[key];
    const next = key.replace(TVL_CHAIN_SUFFIX_RE, "").trim();
    if (!next || next === key) return key;
    key = next;
  }
}

// ---------------------------------------------------------------------------
// extractCleanChainTvls — keep only base-chain TVL keys.
// ---------------------------------------------------------------------------

const TVL_MODIFIER_KEYS = new Set([
  "borrowed", "staking", "pool2", "vesting", "treasury", "offers",
  "doublecounted", "liquidstaking",
]);

export function extractCleanChainTvls(currentChainTvls) {
  const out = {};
  for (const [k, v] of Object.entries(currentChainTvls || {})) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) continue;
    if (k.includes("-")) continue;
    if (TVL_MODIFIER_KEYS.has(k.toLowerCase())) continue;
    out[k] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// parseTvlQuery
// ---------------------------------------------------------------------------

const CHAIN_TOKEN_RE =
  /\b(ethereum\s+mainnet|ethereum|eth|mainnet|base|arbitrum\s+one|arbitrum|arb|op\s+mainnet|optimism\s+mainnet|optimism|op|polygon\s+pos|polygon\s+mainnet|polygon|matic|bnb\s+smart\s+chain|binance\s+smart\s+chain|bnb\s+chain|bsc|bnb|avalanche\s+c-chain|avalanche|avax|solana|sol|tron|trx|sui|bitcoin|btc|linea|scroll|gnosis|xdai|celo|mantle|sonic|blast|berachain|hyperevm|hyperliquid|unichain|ton|toncoin|cosmos|atom|near|aptos|cardano|ada|starknet|fantom|ftm|cronos|zksync|zksync\s+era|metis|mode|worldchain|abstract|ink|soneium|katana|corn)\b/i;

/**
 * Split a TVL query into { query, tokenAddress, chain }:
 * pulls a 0x token contract out, then an optional chain from chainRaw or a
 * trailing "on <chain>" / "(<chain>)" inside the query text.
 */
export function parseTvlQuery(protocolRaw, chainRaw = null) {
  let query = String(protocolRaw ?? "").trim();
  let chain = chainRaw != null && String(chainRaw).trim() !== "" ? String(chainRaw).trim() : null;

  // Malformed address-like tokens are rejected before any extraction.
  assertNoMalformedAddresses(query);

  const addrMatch = query.match(/0x[0-9a-fA-F]{40}/);
  const tokenAddress = addrMatch ? addrMatch[0] : null;
  if (tokenAddress) query = query.replace(addrMatch[0], " ").replace(/\s+/g, " ").trim();

  let inlineChain = null;
  const onMatch = query.match(/\bon\s+([a-zA-Z0-9][a-zA-Z0-9\s-]*?)\s*(?:[.,?)]|$)/i);
  if (onMatch && CHAIN_TOKEN_RE.test(onMatch[1].trim())) {
    inlineChain = onMatch[1].trim();
    query = query.replace(onMatch[0], " ").replace(/\s+/g, " ").trim();
  }
  const paren = query.match(/\(([^)]+)\)/);
  if (!inlineChain && paren && CHAIN_TOKEN_RE.test(paren[1].trim())) {
    inlineChain = paren[1].trim();
    query = query.replace(paren[0], " ").replace(/\s+/g, " ").trim();
  }
  // A structured chain and a distinct inline scope conflict — never first-wins.
  if (chain && inlineChain && canonChain(chain) !== canonChain(inlineChain)) {
    throw Object.assign(
      new Error(`conflicting chain scopes: '${chain}' vs inline '${inlineChain}'`),
      { http: 400 }
    );
  }
  chain = chain || inlineChain;
  return { query, tokenAddress, chain };
}

// ---------------------------------------------------------------------------
// Case A — token DEX pool liquidity
// ---------------------------------------------------------------------------

const GECKO_NET_FOR_TVL = {
  ethereum: "eth",
  base: "base",
  polygon: "polygon_pos",
  arbitrum: "arbitrum",
  optimism: "optimism",
  bsc: "bsc",
  avalanche: "avax",
  solana: "solana",
  tron: "tron",
  sui: "sui",
  bitcoin: "bitcoin",
  linea: "linea",
  scroll: "scroll",
  gnosis: "xdai",
  celo: "celo",
  mantle: "mantle",
  sonic: "sonic",
  blast: "blast",
  berachain: "berachain",
  hyperevm: "hyperevm",
  unichain: "unichain",
  zksync: "zksync",
  metis: "metis",
  mode: "mode",
  worldchain: "worldchain",
  ink: "ink",
  soneium: "soneium",
};

async function tokenPoolTvl(tokenAddress, chain, asOf) {
  const chainCanon = chain ? canonChain(chain) : null;
  const pools = [];
  const cacheAges = [];
  let providersSucceeded = 0;

  let malformedEntries = 0;
  try {
    const { data: d, cacheAgeSec } = await cachedJson(`${DEXSCREENER_TOKEN_URL}${tokenAddress}`, { timeoutMs: 12000 });
    // Validate the provider array BEFORE counting the provider as a success:
    // a malformed payload is a failed read, not evidence of zero pools.
    if (d != null && typeof d === "object" && (d.pairs === null || Array.isArray(d.pairs))) {
      providersSucceeded++;
      cacheAges.push(cacheAgeSec);
      for (const p of d.pairs || []) {
        if (!validAmount(p?.liquidity?.usd)) {
          malformedEntries++; // present-but-unreadable liquidity — not a zero
          continue;
        }
        const liq = Number(p.liquidity.usd);
        if (liq <= 0) continue; // genuine numeric zeros carry no liquidity signal
        pools.push({
          chain: p.chainId || "unknown",
          pairAddress: p.pairAddress || "",
          liquidityUsd: liq,
          dex: p.dexId || null,
          source: "dexscreener",
        });
      }
    } else {
      malformedEntries++;
    }
  } catch {
    /* DexScreener unavailable; GeckoTerminal may still answer */
  }

  const geckoNet = chainCanon ? GECKO_NET_FOR_TVL[chainCanon] : null;
  if (geckoNet) {
    try {
      const { data: g, cacheAgeSec } = await cachedJson(
        `${GECKO_POOLS_URL}${geckoNet}/tokens/${tokenAddress.toLowerCase()}/pools`,
        { timeoutMs: 12000 }
      );
      if (g != null && typeof g === "object" && Array.isArray(g.data)) {
        providersSucceeded++;
        cacheAges.push(cacheAgeSec);
        for (const item of g.data) {
          const a = item?.attributes || {};
          if (!validAmount(a.reserve_in_usd)) {
            malformedEntries++;
            continue;
          }
          const liq = Number(a.reserve_in_usd);
          if (liq <= 0) continue;
          pools.push({
            chain: chainCanon,
            pairAddress: a.address || item.id || "",
            liquidityUsd: liq,
            dex: geckoNet,
            source: "geckoterminal",
          });
        }
      } else {
        malformedEntries++;
      }
    } catch {
      /* GeckoTerminal unavailable */
    }
  }

  if (providersSucceeded === 0) {
    throw unavailable(`DEX pool liquidity unavailable for ${tokenAddress}: all upstream providers failed`);
  }
  // Malformed-nonempty evidence is NOT a zero: providers answered with pool
  // entries (or payloads) whose values all failed validation. A source
  // failure must never read as real zero liquidity.
  if (pools.length === 0 && malformedEntries > 0) {
    throw unavailable(
      `DEX pool liquidity unreadable for ${tokenAddress}: ${malformedEntries} pool record(s) had missing/invalid liquidity values — cannot distinguish from real zero`
    );
  }

  // Dedupe by chain + pair contract address across both indexers.
  const seen = new Set();
  const deduped = [];
  for (const p of pools) {
    const key = `${canonChain(p.chain)}:${String(p.pairAddress).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push({ ...p, chainCanon: canonChain(p.chain) });
  }

  const filtered = chainCanon ? deduped.filter((p) => p.chainCanon === chainCanon) : deduped;
  const totalUsd = deduped.reduce((s, p) => s + p.liquidityUsd, 0);
  const chainUsd = chainCanon ? filtered.reduce((s, p) => s + p.liquidityUsd, 0) : null;
  const globalUsd = round2(totalUsd);
  if (!validTvl(globalUsd)) {
    throw unavailable(`summed DEX liquidity ${globalUsd} for ${tokenAddress} is outside the canonical range [0, 1e13]`);
  }
  // With a chain filter the requested scope is primary; the all-chain total
  // is exposed separately as global_tvl_usd. An EMPTY scope is never a scored
  // zero — the numeric TVL fields stay null while the verdict/confidence
  // carry the honest "no pools found" signal.
  const chainEmpty = Boolean(chainCanon) && filtered.length === 0;
  const globalEmpty = !chainCanon && deduped.length === 0;
  const scopedUsd = chainEmpty || globalEmpty ? null : chainCanon ? round2(chainUsd) : globalUsd;
  const top = [...filtered]
    .sort((a, b) => b.liquidityUsd - a.liquidityUsd)
    .slice(0, 5)
    .map((p) => ({ chain: p.chain, pair_address: p.pairAddress, liquidity_usd: round2(p.liquidityUsd), dex: p.dex }));

  const sources = [...new Set(deduped.map((p) => p.source))].join("+") || "none";
  // Emptiness is judged in the REQUESTED scope: a chain filter that matches
  // zero pools is chain_no_pools_found even when other chains have pools.
  const chainNoPools = Boolean(chainCanon) && filtered.length === 0;
  const noPools = !chainCanon && deduped.length === 0;
  const emptyScope = chainNoPools || noPools;
  let answer;
  if (chainNoPools) {
    answer = `0 DEX pools found for token ${tokenAddress} on ${chain}${deduped.length ? ` (${deduped.length} pool(s) / $${globalUsd.toLocaleString("en-US")} total exist on other chains)` : ""}.`;
  } else if (noPools) {
    answer = `No DEX pools found for token ${tokenAddress} across the covered chains; liquidity is unknown, not zero.`;
  } else {
    const chainNote = chainCanon
      ? `; $${round2(chainUsd).toLocaleString("en-US")} of it on ${chain}`
      : "";
    answer = `Token ${tokenAddress} has $${globalUsd.toLocaleString("en-US")} total DEX liquidity across ${deduped.length} pool(s)${chainNote}.`;
  }
  return {
    answer,
    protocol_or_chain: tokenAddress,
    tvl_usd: scopedUsd,
    global_tvl_usd: globalEmpty ? null : globalUsd,
    chain_tvl_usd: chainCanon == null ? null : chainEmpty ? null : round2(chainUsd),
    pool_count: filtered.length,
    top_pools: top,
    as_of: asOf,
    source: sources,
    cache_age_sec: cacheAges.length ? Math.max(...cacheAges) : 0,
    evidence_sha256: evidenceHash({ tokenAddress, chain, pools: deduped.map((p) => [p.chainCanon, p.pairAddress, round2(p.liquidityUsd)]) }),
    verdict: chainNoPools ? "chain_no_pools_found" : noPools ? "no_pools_found" : "verified",
    confidence: emptyScope ? 0.6 : 0.95,
    reason: `Summed finite positive liquidity.usd across ${deduped.length} deduplicated DEX pool(s) from ${sources}${chainCanon ? `, filtered to chain '${chain}'` : ""}; ${providersSucceeded} upstream provider(s) responded.`,
  };
}

// ---------------------------------------------------------------------------
// Case B — chain TVL
// ---------------------------------------------------------------------------

async function chainTvl(query, asOf) {
  const { data: chains, cacheAgeSec } = await cachedJson(LLAMA_CHAINS_URL, { timeoutMs: 15000 });
  const qCanon = canonChain(query);
  const list = Array.isArray(chains) ? chains : [];
  const matches = list.filter(
    (c) => canonChain(c?.name) === qCanon || canonChain(c?.gecko_id) === qCanon || String(c?.chainId) === String(query)
  );
  if (!matches.length) return null;
  // DefiLlama lists alias rows (e.g. a zero-TVL "Optimism" next to "OP Mainnet");
  // the row carrying real TVL is the honest answer.
  matches.sort((a, b) => (validTvl(b?.tvl) ? Number(b.tvl) : -1) - (validTvl(a?.tvl) ? Number(a.tvl) : -1));
  const entry = matches[0];
  // Missing, null, negative, empty, non-finite or out-of-bounds TVL is
  // unavailable data — never coerced into a "verified" zero. An explicit
  // numeric zero stays a genuine zero.
  if (!validTvl(entry.tvl)) {
    throw Object.assign(
      new Error(`DefiLlama chain entry '${entry.name}' carries no valid TVL figure (got ${JSON.stringify(entry.tvl)})`),
      { http: 502, status: "unavailable" }
    );
  }
  const tvl = round2(Number(entry.tvl));
  const answer = `${entry.name} has $${tvl.toLocaleString("en-US")} in DeFi TVL (DefiLlama chain listing).`;
  return {
    answer,
    protocol_or_chain: entry.name,
    tvl_usd: tvl,
    global_tvl_usd: tvl,
    chain_tvl_usd: tvl,
    as_of: asOf,
    source: LLAMA_CHAINS_URL,
    cache_age_sec: cacheAgeSec,
    evidence_sha256: evidenceHash(entry),
    verdict: "verified",
    confidence: 1.0,
    reason: `DefiLlama /v2/chains entry '${entry.name}'${entry.chainId != null ? ` (chainId ${entry.chainId})` : ""}; list cached up to 60s.`,
  };
}

// ---------------------------------------------------------------------------
// Case C — DeFi protocol TVL
// ---------------------------------------------------------------------------

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// DefiLlama rebrands and common short names -> canonical fetch slug.
// Values are api.llama.fi/protocol/{slug} endpoints verified live: some
// aggregates live under hub slugs that appear neither in /protocols nor in
// parentProtocol markers ("sky", "ether.fi"), while stale markers like
// parent#maker / parent#ether-fi have no endpoint at all.
const PROTOCOL_ALIASES = {
  curve: "curve-finance",
  compound: "compound-finance",
  eigenlayer: "eigencloud",
  maker: "sky",
  makerdao: "sky",
  etherfi: "ether.fi",
  "ether-fi": "ether.fi",
  sushiswap: "sushi",
  convex: "convex-finance",
  frax: "frax-finance",
};

// Fetchable combined-ecosystem pages absent from both the /protocols list
// and every parentProtocol marker (verified against api.llama.fi).
const KNOWN_AGGREGATE_SLUGS = new Set(["sky", "ether.fi"]);

const PARENT_SUFFIXES = ["finance", "protocol", "dex"];

/**
 * Resolve a free-text protocol query against the DefiLlama /protocols list.
 * Pure: returns { targetSlug, isParentProtocol } or throws http 404.
 * Priority: parent aggregate -> exact protocol/child -> parent suffix guess.
 */
export function resolveProtocolSlug(query, list) {
  const protocols = Array.isArray(list) ? list : [];

  // A slug is a combined parent aggregate when any child declares
  // parentProtocol "parent#<slug>".
  const parentSlugs = new Set();
  for (const p of protocols) {
    const pp = p?.parentProtocol;
    if (typeof pp === "string" && pp.startsWith("parent#")) {
      parentSlugs.add(pp.slice("parent#".length));
    }
  }

  const qSlug = slugify(query);
  const qName = String(query || "").trim().toLowerCase();
  const aliased = PROTOCOL_ALIASES[qSlug] || qSlug;
  const vFixed = aliased.replace(/v(\d+)$/, "-v$1"); // "aavev3" -> "aave-v3"
  const candidates = [...new Set([aliased, vFixed, qSlug])];

  // (a) Bare parent name -> combined aggregate across versions.
  if (parentSlugs.has(aliased) || KNOWN_AGGREGATE_SLUGS.has(aliased)) {
    return { targetSlug: aliased, isParentProtocol: true };
  }

  // (b) Exact protocol or child match ("Aave V3", "Curve DEX", "Rocket Pool").
  for (const c of candidates) {
    const entry =
      protocols.find((p) => p.slug === c) ||
      protocols.find((p) => slugify(p?.name) === c) ||
      protocols.find((p) => (p?.name || "").toLowerCase() === qName);
    if (entry?.slug) {
      return { targetSlug: entry.slug, isParentProtocol: false };
    }
  }

  // (c) Common parent suffixes ("spark" -> "spark-finance").
  for (const suf of PARENT_SUFFIXES) {
    const cand = `${aliased}-${suf}`;
    if (parentSlugs.has(cand)) {
      return { targetSlug: cand, isParentProtocol: true };
    }
  }

  const err = new Error(`unknown DeFi protocol or chain '${query}'`);
  err.http = 404;
  throw err;
}

async function protocolTvl(query, chain, asOf) {
  const { data: protocols, cacheAgeSec: listAge } = await cachedJson(LLAMA_PROTOCOLS_URL, { timeoutMs: 25000 });
  const list = Array.isArray(protocols) ? protocols : [];
  const { targetSlug, isParentProtocol } = resolveProtocolSlug(query, list);

  const url = `${LLAMA_PROTOCOL_URL}${targetSlug}`;
  const { data, cacheAgeSec: detailAge } = await cachedJson(url, { timeoutMs: 20000 });
  const cacheAgeSec = Math.max(listAge, detailAge);

  const cleanChainTvls = extractCleanChainTvls(data?.currentChainTvls);
  const tvlTail = Array.isArray(data?.tvl) && data.tvl.length ? data.tvl[data.tvl.length - 1] : null;
  // B-04: only an explicit, valid global tail is scored. Missing, null,
  // empty-string, negative or nonfinite coverage is unavailable — NEVER
  // reconstructed by summing chain records of unknown completeness, and never
  // coerced to zero. A genuine numeric zero tail is a real answer.
  if (!validAmount(tvlTail?.totalLiquidityUSD)) {
    throw unavailable(
      `DefiLlama protocol '${targetSlug}' detail is missing a valid global TVL figure (totalLiquidityUSD tail unreadable) — cannot distinguish from real zero`
    );
  }
  const globalTvlUsd = Number(tvlTail.totalLiquidityUSD);
  if (!validTvl(globalTvlUsd)) {
    throw unavailable(`DefiLlama protocol '${targetSlug}' TVL ${globalTvlUsd} is outside the canonical range [0, 1e13]`);
  }
  const globalRounded = round2(globalTvlUsd);

  const chainCanon = chain ? canonChain(chain) : null;
  let chainTvlUsd = null;
  let matchedChain = null;
  let verdict = "verified";
  let confidence = 1.0;
  let answer;
  if (chainCanon) {
    matchedChain = Object.keys(cleanChainTvls).find((k) => canonChain(k) === chainCanon) || null;
    if (matchedChain) {
      // The requested scope is the primary scored field; the global total is
      // preserved separately. The scoped value must itself be a valid amount
      // inside the canonical range — a malformed scoped record is unavailable.
      if (!validTvl(cleanChainTvls[matchedChain])) {
        throw unavailable(
          `DefiLlama chain TVL for ${data?.name || targetSlug} on '${matchedChain}' is missing/invalid — cannot distinguish from real zero`
        );
      }
      chainTvlUsd = round2(Number(cleanChainTvls[matchedChain]));
      answer = `${data?.name || targetSlug} TVL on ${matchedChain} is $${chainTvlUsd.toLocaleString("en-US")} (global ${data?.name || targetSlug} TVL across all chains: $${globalRounded.toLocaleString("en-US")}) (DefiLlama).`;
    } else {
      // No listing for this chain is not proof of zero deployment — the scope
      // is unknown, so the scored fields stay null rather than claiming a
      // verified zero.
      chainTvlUsd = null;
      verdict = "chain_not_listed";
      confidence = 0.7;
      answer = `no DefiLlama TVL entry found for ${data?.name || targetSlug} on '${chain}' (global ${data?.name || targetSlug} TVL: $${globalRounded.toLocaleString("en-US")}).`;
    }
  } else {
    const parentNote = isParentProtocol ? " (combined parent protocol across versions)" : "";
    answer = `${data?.name || targetSlug} has $${globalRounded.toLocaleString("en-US")} total DeFi TVL${parentNote} (DefiLlama).`;
  }

  const chainTvls = Object.entries(cleanChainTvls)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([c, v]) => ({ chain: c, tvl_usd: round2(v) }));

  const name = data?.name || targetSlug;
  const reason = `DefiLlama ${url}${isParentProtocol ? " parent aggregate" : ""}${chainCanon ? `; chain filter '${chain}'${matchedChain ? ` matched '${matchedChain}'` : " matched no deployment"}` : ""}; lists cached up to 60s.`;
  return {
    answer,
    protocol_or_chain: name,
    slug: targetSlug,
    is_parent_protocol: isParentProtocol,
    tvl_usd: chainCanon ? chainTvlUsd : globalRounded,
    global_tvl_usd: globalRounded,
    chain_tvl_usd: chainCanon ? chainTvlUsd : null,
    chain: matchedChain,
    chain_tvls: chainTvls,
    as_of: asOf,
    source: url,
    cache_age_sec: cacheAgeSec,
    evidence_sha256: evidenceHash({ slug: targetSlug, name, tvlTail, cleanChainTvls, chain: matchedChain }),
    verdict,
    confidence,
    reason,
  };
}

// ---------------------------------------------------------------------------
// tvlLookup
// ---------------------------------------------------------------------------

export async function tvlLookup(protocolRaw, chainRaw = null) {
  const { query, tokenAddress, chain } = parseTvlQuery(protocolRaw, chainRaw);
  const asOf = new Date().toISOString();

  // Case A — a 0x contract address means DEX pool liquidity for that token.
  if (tokenAddress) return tokenPoolTvl(tokenAddress, chain, asOf);

  // Case B — a bare chain name with no protocol and no chain filter.
  if (!chain && query) {
    const hit = await chainTvl(query, asOf);
    if (hit) return hit;
  }

  // Case C — DeFi protocol (possibly with a chain filter).
  if (!query) {
    const err = new Error("missing protocol, chain, pool, or token to look up");
    err.http = 400;
    throw err;
  }
  return protocolTvl(query, chain, asOf);
}
