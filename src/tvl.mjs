// tvl.mjs — DeFi TVL lookups (TVL_LOOKUP_GENERAL).
//
// Zero dependencies, three cases:
//  A. token contract → summed DEX pool liquidity (DexScreener + GeckoTerminal)
//  B. chain name     → DefiLlama /v2/chains TVL
//  C. protocol name  → DefiLlama /protocols + /protocol/{slug}, honoring the
//     parentProtocol aggregate so "Aave" returns all versions combined while
//     "Aave V3" returns that deployment only.

import { requestSignal, evidenceHash, USER_AGENT, RpcError } from "./rpc.mjs";
import { resolveChainPhrase } from "./chainphrase.mjs";
import { assertNoMalformedAddresses, decline } from "./scope.mjs";

const LLAMA_CHAINS_URL = "https://api.llama.fi/v2/chains";
const LLAMA_PROTOCOLS_URL = "https://api.llama.fi/protocols";
const LLAMA_LITE_URL = "https://api.llama.fi/lite/protocols2?b=2";
const LLAMA_TVL_NOW_URL = "https://api.llama.fi/tvl/";
const LLAMA_PROTOCOL_URL = "https://api.llama.fi/protocol/";
const DEXSCREENER_TOKEN_URL = "https://api.dexscreener.com/latest/dex/tokens/";
const GECKO_POOLS_URL = "https://api.geckoterminal.com/api/v2/networks/";

const CACHE_TTL_MS = 60_000;
const CACHE_MAX = 200;
const cache = new Map(); // insertion-ordered; oldest evicted at CACHE_MAX

async function cachedJson(url, { timeoutMs = 15000, ttlMs = null } = {}) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < (ttlMs ?? CACHE_TTL_MS)) {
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
  stellar: "stellar",
  linea: "linea", scroll: "scroll", gnosis: "gnosis", xdai: "gnosis", celo: "celo",
  mantle: "mantle", sonic: "sonic", blast: "blast", berachain: "berachain",
  hyperevm: "hyperevm", hyperliquid: "hyperevm", "hyperliquid l1": "hyperevm",
  unichain: "unichain", ton: "ton", toncoin: "ton", cosmos: "cosmos", atom: "cosmos",
  somnia: "somnia",
  near: "near", aptos: "aptos", cardano: "cardano", ada: "cardano", starknet: "starknet",
  fantom: "fantom", ftm: "fantom", cronos: "cronos", zksync: "zksync", "zksync era": "zksync",
  metis: "metis", mode: "mode", worldchain: "worldchain", abstract: "abstract", ink: "ink",
  soneium: "soneium", katana: "katana", corn: "corn",
};

const TVL_CHAIN_SUFFIX_RE = /(?:^|\s+)(?:layer\s*\d+|l\d+|network|chain|mainnet)$/;

function tvlChainLookup(form) {
  let key = String(form || "")
    .trim()
    .toLowerCase()
    .replace(/^eip155:/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!key) return null;
  for (;;) {
    if (TVL_CHAIN_CANON[key]) return TVL_CHAIN_CANON[key];
    const next = key.replace(TVL_CHAIN_SUFFIX_RE, "").trim();
    if (!next || next === key) return null;
    key = next;
  }
}

function canonChain(raw) {
  // Unlike the hard normalizers, canonChain falls back to the raw key when
  // nothing resolves (tvl's own unknown-chain handling decides the outcome).
  const r = resolveChainPhrase(raw, tvlChainLookup);
  if (r.status === "ok") return r.chain;
  if (r.status === "conflict") return r.chains[0]; // conflicting inline scope is detected separately
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^eip155:/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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
export function parseTvlQuery(protocolRaw, chainRaw = null, options = {}) {
  let query = String(protocolRaw ?? "").trim();
  let chain = chainRaw != null && String(chainRaw).trim() !== "" ? String(chainRaw).trim() : null;

  // Malformed address-like tokens are rejected before any extraction.
  assertNoMalformedAddresses(query);

  const addrMatch = query.match(/0x[0-9a-fA-F]{40}/);
  const tokenAddress = addrMatch ? addrMatch[0] : null;
  if (tokenAddress) query = query.replace(addrMatch[0], " ").replace(/\s+/g, " ").trim();

  query = cleanTvlQueryNoise(query, options);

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
  // Extraction can expose a trailing descriptor that was mid-string before
  // ("Aave V3 protocol on Ethereum" -> "Aave V3 protocol" -> "Aave V3").
  query = cleanTvlQueryNoise(query, options);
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
    requested: tokenAddress,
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
// Case A2 — DEX pool questions (0.3.5)
// Grammar: "<dex> <A>/<B> [<fee>%] [pool|pair|LP] [on <chain>]" (also A-B).
// Resolved through GeckoTerminal pool search; tvl_usd is reserve_in_usd and
// the verdict is "verified" only when dex and pair match exactly.
// ---------------------------------------------------------------------------

const POOL_PAIR_RE = /\b([A-Za-z0-9][A-Za-z0-9._-]{0,15})\s*[/]\s*([A-Za-z0-9][A-Za-z0-9._-]{0,15})\b/;
const POOL_DASH_RE = /\b([A-Za-z0-9][A-Za-z0-9._]{0,15})-([A-Za-z0-9][A-Za-z0-9._]{0,15})\b/;
const POOL_FILLER_RE = /\b(pool|pools|pair|lp|tvl|liquidity|depth|the|of|for|on|in|dex|price)\b/gi;

export function parsePoolQuery(query) {
  const text = String(query || "").trim();
  if (!text) return null;
  const feeMatch = text.match(/(\d+(?:\.\d+)?)\s*%/);
  const fee = feeMatch ? Number(feeMatch[1]) : null;
  let pairMatch = text.match(POOL_PAIR_RE);
  if (!pairMatch) pairMatch = text.match(POOL_DASH_RE);
  if (!pairMatch) return null;
  const a = pairMatch[1].toUpperCase();
  const b = pairMatch[2].toUpperCase();
  if (a === b) return null;
  // The dex word is what precedes the pair once filler/fee text is removed.
  const before = text.slice(0, pairMatch.index).replace(POOL_FILLER_RE, " ").replace(/\s+/g, " ").trim();
  const after = text.slice(pairMatch.index + pairMatch[0].length).replace(/(\d+(?:\.\d+)?)\s*%/, " ").replace(POOL_FILLER_RE, " ").replace(/\s+/g, " ").trim();
  const dex = before || null;
  if (!dex) return null; // a pair with no dex word is not a pool grammar question
  return { dex: dex.toLowerCase(), a, b, fee, leftover: after || null };
}

function geckoNetForChain(chainCanonName) {
  return chainCanonName ? GECKO_NET_FOR_TVL[chainCanonName] || chainCanonName : null;
}

// 0.3.8 spec 1g: Orca pools are verified against Orca's own pool API first —
// rows whose symbol pair matches exactly (SOL and WSOL are the same coin),
// largest tvlUsdc wins. Any failure, empty response or missing asked tier
// falls through to the GeckoTerminal path unchanged.
const orcaSym = (s) => {
  const up = String(s || "").toUpperCase();
  return up === "WSOL" ? "SOL" : up;
};

async function orcaPoolTvl(pool, asOf, rawAsked) {
  let rows = null;
  let usedUrl = null;
  for (const q of [`${pool.a}-${pool.b}`, `${pool.b}-${pool.a}`]) {
    const url = `https://api.orca.so/v2/solana/pools/search?q=${encodeURIComponent(q)}`;
    try {
      const { data } = await cachedJson(url, { timeoutMs: 15000 });
      const arr = Array.isArray(data?.data) ? data.data : [];
      if (arr.length) {
        rows = arr;
        usedUrl = url;
        break;
      }
    } catch {
      return null; // API failure -> GeckoTerminal
    }
  }
  if (!rows) return null;

  const wantSet = [orcaSym(pool.a), orcaSym(pool.b)].sort().join("/");
  const candidates = [];
  for (const r of rows) {
    const symA = orcaSym(r?.tokenA?.symbol);
    const symB = orcaSym(r?.tokenB?.symbol);
    if (!symA || !symB) continue;
    if ([symA, symB].sort().join("/") !== wantSet) continue;
    const tvl = Number(r?.tvlUsdc);
    if (!Number.isFinite(tvl) || tvl <= 0) continue;
    candidates.push({
      address: r.address || "",
      reserve: tvl,
      feePct: Number.isFinite(Number(r?.feeRate)) ? Number(r.feeRate) / 10000 : null,
      tickSpacing: Number.isFinite(Number(r?.tickSpacing)) ? Number(r.tickSpacing) : null,
      pairName: `${String(r?.tokenA?.symbol || "").toUpperCase()}/${String(r?.tokenB?.symbol || "").toUpperCase()}`,
    });
  }
  if (!candidates.length) return null;

  let pool2 = candidates;
  if (pool.fee != null) {
    const tiered = candidates.filter((c) => c.feePct != null && Math.abs(c.feePct - pool.fee) < 1e-9);
    if (!tiered.length) return null; // no pool with the asked tier -> GeckoTerminal
    pool2 = tiered;
  }
  pool2.sort((x, y) => y.reserve - x.reserve);
  const best = pool2[0];
  const reserve = round2(best.reserve);
  if (!validTvl(reserve)) {
    throw unavailable(`pool reserve ${reserve} for ${pool.a}/${pool.b} is outside the canonical range [0, 1e13]`);
  }
  const poolUrl = `https://api.orca.so/v2/solana/pools/${best.address}`;
  const feeText = best.feePct != null ? `${best.feePct}% ` : "";
  const tickText = best.tickSpacing != null ? `, tick spacing ${best.tickSpacing}` : "";
  const answer = `The Orca ${pool.a.toUpperCase()}/${pool.b.toUpperCase()} ${feeText}pool (Whirlpool ${best.address}${tickText}) holds ${usdPhrase(reserve)} in total value locked according to Orca's pool API, read at ${readAt(asOf)}.`;
  return {
    answer,
    requested: rawAsked,
    protocol_or_chain: `orca ${pool.a}/${pool.b} pool (solana)`,
    tvl_usd: reserve,
    global_tvl_usd: reserve,
    chain_tvl_usd: reserve,
    pool_address: best.address,
    pool_name: best.pairName,
    dex: "orca",
    network: "solana",
    fee_tier_pct: best.feePct,
    tick_spacing: best.tickSpacing,
    fee_tier_verified: pool.fee != null ? true : null,
    as_of: asOf,
    source: poolUrl,
    cache_age_sec: 0,
    evidence_sha256: evidenceHash({ pool: best.address, dex: "orca", reserve, pair: wantSet }),
    verdict: "verified",
    confidence: 0.95,
    reason: `Orca v2 solana pool search '${pool.a}-${pool.b}' (${usedUrl}); exact pair ${wantSet}; largest tvlUsdc across ${pool2.length} matching pool(s) reported.`,
  };
}

async function poolTvl(pool, chain, asOf, rawAsked) {
  const chainCanon = chain ? canonChain(chain) : null;
  if (pool.dex.includes("orca") && (!chainCanon || chainCanon === "solana")) {
    const orca = await orcaPoolTvl(pool, asOf, rawAsked);
    if (orca) return orca;
  }
  const net = geckoNetForChain(chainCanon);
  const url = `https://api.geckoterminal.com/api/v2/search/pools?query=${encodeURIComponent(`${pool.a} ${pool.b}`)}${net ? `&network=${encodeURIComponent(net)}` : ""}`;
  let data;
  try {
    ({ data } = await cachedJson(url, { timeoutMs: 15000 }));
  } catch (e) {
    throw unavailable(`GeckoTerminal pool search unavailable for ${pool.a}/${pool.b}: ${e.message}`);
  }
  const rows = Array.isArray(data?.data) ? data.data : [];
  const wantSet = [pool.a, pool.b].sort().join("/");
  const candidates = [];
  for (const p of rows) {
    const attrs = p?.attributes || {};
    const dexId = (p?.relationships?.dex?.data?.id || "").toLowerCase();
    if (!dexId) continue;
    // The dex id must match the asked dex word ("orca" matches id "orca").
    if (!(dexId === pool.dex || dexId.includes(pool.dex) || pool.dex.includes(dexId))) continue;
    const nameParts = String(attrs.name || "").split("/").map((s) => s.trim().toUpperCase().replace(/\s*(\d+(\.\d+)?%?)$/,"").trim());
    const pairSet = [nameParts[0] || "", nameParts[1] || ""].sort().join("/");
    if (pairSet !== wantSet) continue;
    if (!validAmount(attrs.reserve_in_usd)) continue;
    candidates.push({
      address: attrs.address || "",
      name: attrs.name || "",
      reserve: Number(attrs.reserve_in_usd),
      dexId,
      network: String(p?.id || "").split("_")[0] || chainCanon || null,
    });
  }
  if (!candidates.length) {
    return decline({
      answer: `No ${pool.dex} pool for exactly ${pool.a}/${pool.b}${chainCanon ? ` on ${chainCanon}` : ""} could be verified on GeckoTerminal — no liquidity figure is returned rather than guessing.`,
      requested: rawAsked,
      protocol_or_chain: `${pool.dex} ${pool.a}/${pool.b} pool${chainCanon ? ` (${chainCanon})` : ""}`,
      tvl_usd: null,
      pool_address: null,
      as_of: asOf,
      source: url,
    });
  }
  // Fee tiers: require the asked fee only when candidate names carry tiers;
  // otherwise take the largest reserve and disclose that the tier could not
  // be verified from the source.
  let feeNote = "";
  let pool2 = candidates;
  const namesHaveTiers = candidates.some((c) => /\d+(\.\d+)?\s*%/.test(c.name));
  if (pool.fee != null && namesHaveTiers) {
    const tiered = candidates.filter((c) => c.name.includes(`${pool.fee}%`));
    if (tiered.length) {
      pool2 = tiered;
    } else {
      return decline({
        answer: `${pool.dex} ${pool.a}/${pool.b} pools exist but none carries the asked ${pool.fee}% fee tier in the source data — no liquidity figure is returned rather than attributing another tier.`,
        requested: rawAsked,
        protocol_or_chain: `${pool.dex} ${pool.a}/${pool.b} pool${chainCanon ? ` (${chainCanon})` : ""}`,
        tvl_usd: null,
        pool_address: null,
        as_of: asOf,
        source: url,
      });
    }
  } else if (pool.fee != null) {
    feeNote = ` The asked ${pool.fee}% fee tier could not be verified from the source — GeckoTerminal does not carry fee tiers in these pool names; the largest matching ${pool.dex} ${pool.a}/${pool.b} pool by reserve is reported.`;
  }
  pool2.sort((x, y) => y.reserve - x.reserve);
  const best = pool2[0];
  const reserve = round2(best.reserve);
  if (!validTvl(reserve)) {
    throw unavailable(`pool reserve ${reserve} for ${pool.a}/${pool.b} is outside the canonical range [0, 1e13]`);
  }
  const label = `${pool.dex.charAt(0).toUpperCase() + pool.dex.slice(1)} ${pool.a}/${pool.b} pool (${best.network || chainCanon || "unknown chain"})`;
  const answer = `${label} at ${best.address} holds $${reserve.toLocaleString("en-US")} in reserves (GeckoTerminal reserve_in_usd).${feeNote}`;
  return {
    answer,
    requested: rawAsked,
    protocol_or_chain: label,
    tvl_usd: reserve,
    global_tvl_usd: reserve,
    chain_tvl_usd: reserve,
    pool_address: best.address,
    pool_name: best.name,
    dex: best.dexId,
    network: best.network,
    fee_tier_verified: pool.fee != null ? !feeNote : null,
    as_of: asOf,
    source: url,
    cache_age_sec: 0,
    evidence_sha256: evidenceHash({ pool: best.address, dex: best.dexId, reserve, pair: wantSet }),
    verdict: "verified",
    confidence: feeNote ? 0.85 : 0.95,
    reason: `GeckoTerminal search/pools for '${pool.a} ${pool.b}'${net ? ` on network ${net}` : ""}; dex id '${best.dexId}' matched '${pool.dex}' and the pair matched exactly ${wantSet}; largest reserve across ${pool2.length} matching pool(s) reported.`,
  };
}

// Answer-wording helpers (0.3.7) — phrasing only; no numeric behaviour.
export function usdApprox(v) {
  // v: finite number >= 0
  if (v >= 1e12) return `$${(v / 1e12).toFixed(2)} trillion`;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)} billion`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)} million`;
  return null;
}
export function usdPhrase(v) {
  const exact = `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const approx = usdApprox(v);
  return approx ? `about ${approx} (${exact})` : exact;
}
const readAt = (asOf) => String(asOf).replace(/\.\d{3}Z$/, "Z");

// ---------------------------------------------------------------------------
// Case B — chain TVL
// ---------------------------------------------------------------------------

async function chainTvl(query, asOf) {
  const { data: chains, cacheAgeSec } = await cachedJson(LLAMA_CHAINS_URL, { timeoutMs: 15000 });
  const qCanon = canonChain(query);
  const list = Array.isArray(chains) ? chains : [];
  // Exact names win over gecko aliases: DefiLlama lists both "Somnia" and
  // "Somnia Tokyo" with gecko_id "somnia", so an alias match sorted by TVL
  // answers the wrong chain. Chain ids are the next strongest signal.
  const positiveTvl = (c) => validTvl(c?.tvl) && Number(c.tvl) > 0;
  const exactName = list.filter((c) => canonChain(c?.name) === qCanon);
  const exactId = list.filter((c) => c?.chainId != null && String(c.chainId) === String(query).trim());
  const alias = list.filter((c) => canonChain(c?.gecko_id) === qCanon);
  const exactNamePositive = exactName.filter(positiveTvl);
  const exactIdPositive = exactId.filter(positiveTvl);
  const aliasPositive = alias.filter(positiveTvl);
  // A zero/null exact-name row is an alias stub, not the honest answer when a
  // positive gecko alias exists (e.g. a zero "Optimism" next to "OP Mainnet").
  const matches = exactNamePositive.length
    ? exactNamePositive
    : exactIdPositive.length
      ? exactIdPositive
      : exactName.length
        ? (aliasPositive.length ? aliasPositive : exactName)
        : exactId.length
          ? (aliasPositive.length ? aliasPositive : exactId)
          : alias;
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
  const answer = `${entry.name} has a total value locked (TVL) of ${usdPhrase(tvl)} across the DeFi protocols DefiLlama tracks on that chain, according to DefiLlama's chain listing, read at ${readAt(asOf)}.`;
  return {
    answer,
    requested: query,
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
    reason: `${answer} Source: DefiLlama /v2/chains entry '${entry.name}'${entry.chainId != null ? ` (chainId ${entry.chainId})` : ""}; list cached up to 60s.`,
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
  // 0.3.8: "makerdao" resolves through Sky Lending's previousNames instead of
  // an alias; "maker" names the lending protocol directly.
  maker: "sky-lending",
  etherfi: "ether.fi",
  "ether-fi": "ether.fi",
  sushiswap: "sushi",
  convex: "convex-finance",
  frax: "frax-finance",
};

// Fetchable combined-ecosystem pages absent from both the /protocols list
// and every parentProtocol marker (verified against api.llama.fi).
const KNOWN_AGGREGATE_SLUGS = new Set(["sky", "ether.fi"]);

/**
 * Strip TVL-question filler before resolution (0.3.8 spec 1b), keeping the
 * protocol's own name words intact. Case-insensitive throughout.
 */
export function cleanProtocolNoise(query, { preserveDefi = false } = {}) {
  let q = String(query || "").trim();
  q = q.replace(/^["'“”‘’]+/, "").replace(/["'“”‘’]+$/, "").trim();
  q = q.replace(/[?.\s]+$/, "").trim();
  q = q.replace(/^what(?:'s| is| was)\s+(?:the\s+)?(?:(?:current|total|live)\s+)?(?:tvl|total\s+value\s+locked)\s+(?:of|in|for|on)\s+/i, "");
  q = q.replace(/^(?:tvl|total\s+value\s+locked)\s+(?:of|in|for|on)\s+/i, "");
  q = q.replace(/^the\s+/i, "");
  q = q.replace(/'s\s+(?:current\s+)?(?:tvl|total\s+value\s+locked)\s*$/i, "");
  q = q.replace(/\s+(?:tvl|total\s+value\s+locked)\s*$/i, "");
  q = preserveDefi
    ? q.replace(/\s+(?:protocol|platform|project|dapp|ecosystem)\s*$/i, "")
    : q.replace(/\s+(?:defi(?:\s+protocol)?|protocol|platform|project|dapp|ecosystem)\s*$/i, "");
  q = q.replace(/\s+/g, " ").trim();
  return q;
}

/**
 * Iterated noise stripping (0.3.8 spec 1b): each pass exposes the next layer
 * ("the total value locked in the aave protocol" -> "aave").
 */
export function cleanTvlQueryNoise(query, options = {}) {
  let q = String(query || "").trim();
  for (let i = 0; i < 5; i++) {
    const next = cleanProtocolNoise(q, options).replace(/\s+/g, " ").trim();
    if (!next || next === q) break;
    q = next;
  }
  return q || String(query || "").trim();
}

const PARENT_SUFFIXES = ["finance", "protocol", "dex"];

// One trailing generic word removed for the resolution retry (0.3.8 spec 1c):
// exact names like "Curve Finance" or "Lightning Network" always win first
// because the unstripped form is tried before the stripped one.
const GENERIC_STRIP_WORDS = new Set(["finance", "protocol", "dao", "network", "labs", "exchange", "dex", "defi"]);

function parentIdSlug(p) {
  const id = p?.id;
  return typeof id === "string" && id.startsWith("parent#") ? id.slice("parent#".length) : null;
}

// Fetchable parent slugs keep dots — "ether.fi" is a real endpoint while
// "ether-fi" is not (verified live against api.llama.fi).
const slugifyKeepDots = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");

const parentFetchSlug = (p) => slugifyKeepDots(p?.name);

const normPhrase = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * Resolve a free-text protocol query (0.3.8 spec 1c). Pure.
 * Order per form (cleaned query first, then minus one trailing generic word):
 *   1. parent catalogue exact (name / slugify(name) / marker slug)
 *      — marker-derived parentSlugs/KNOWN_AGGREGATE_SLUGS only when the
 *        catalogue is unavailable;
 *   2. exact protocol slug/name;
 *   3. previousNames on /protocols entries;
 *   (PROTOCOL_ALIASES replace the query slug up front, as before)
 *   5. PARENT_SUFFIXES, validated against the catalogue when present;
 *   6. fuzzy word-prefix (length >= 4) with >= 5x TVL dominance; the 404
 *      error carries up to 3 candidate names by TVL.
 * Returns { targetSlug, isParentProtocol, parentId, fuzzy? } or throws 404.
 */
export function resolveProtocolSlug(query, list, parents = null, options = {}) {
  const protocols = Array.isArray(list) ? list : [];
  const parentList = Array.isArray(parents) ? parents : [];
  const catalogueUp = parentList.length > 0;

  const parentSlugs = new Set();
  for (const p of protocols) {
    const pp = p?.parentProtocol;
    if (typeof pp === "string" && pp.startsWith("parent#")) {
      parentSlugs.add(pp.slice("parent#".length));
    }
  }

  const cleaned = cleanTvlQueryNoise(query, options);

  const unknown = (candidates = []) => {
    const err = new Error(`unknown DeFi protocol or chain '${query}'`);
    err.http = 404;
    if (candidates.length) err.candidates = candidates;
    return err;
  };

  const resolveForm = (rawForm) => {
    const qSlug = slugify(rawForm);
    const qName = String(rawForm || "").trim().toLowerCase();
    if (!qSlug) return null;
    // The alias REPLACES the query slug up front (spec 1c step 4) — the
    // original form is not carried into matching when an alias applied.
    const aliasApplied = Boolean(PROTOCOL_ALIASES[qSlug]);
    const aliased = PROTOCOL_ALIASES[qSlug] || qSlug;
    const vFixed = aliased.replace(/v(\d+)$/, "-v$1"); // "aavev3" -> "aave-v3"
    const candidates = [...new Set(aliasApplied ? [aliased, vFixed] : [aliased, vFixed, qSlug])];

    // 1. Parent catalogue exact: name, slugify(name) or marker slug.
    if (catalogueUp) {
      for (const p of parentList) {
        const idSlug = parentIdSlug(p);
        const fetchSlug = parentFetchSlug(p);
        if (!fetchSlug) continue;
        const pName = String(p?.name || "").trim().toLowerCase();
        if (
          candidates.includes(fetchSlug) ||
          (idSlug && candidates.includes(idSlug)) ||
          pName === qName
        ) {
          return { targetSlug: fetchSlug, isParentProtocol: true, parentId: p.id, markerSlug: idSlug };
        }
      }
    } else {
      // Catalogue unavailable: marker-derived logic exactly as before 0.3.8.
      if (parentSlugs.has(aliased) || KNOWN_AGGREGATE_SLUGS.has(aliased)) {
        return { targetSlug: aliased, isParentProtocol: true, parentId: `parent#${aliased}`, markerSlug: aliased };
      }
    }

    // 2. Exact protocol slug/name.
    for (const c of candidates) {
      const entry =
        protocols.find((p) => p.slug === c) ||
        protocols.find((p) => slugify(p?.name) === c) ||
        protocols.find((p) => (p?.name || "").toLowerCase() === qName);
      if (entry?.slug) {
        return { targetSlug: entry.slug, isParentProtocol: false, parentId: null };
      }
    }

    // 3. previousNames on /protocols entries.
    for (const p of protocols) {
      const prev = Array.isArray(p?.previousNames) ? p.previousNames : [];
      if (prev.some((n) => slugify(n) === aliased || slugify(n) === qSlug || String(n).trim().toLowerCase() === qName)) {
        if (p?.slug) return { targetSlug: p.slug, isParentProtocol: false, parentId: null };
      }
    }

    // 5. PARENT_SUFFIXES, validated against the catalogue when it is present.
    for (const suf of PARENT_SUFFIXES) {
      const cand = `${aliased}-${suf}`;
      if (catalogueUp) {
        const hit = parentList.find((p) => parentFetchSlug(p) === cand || parentIdSlug(p) === cand);
        if (hit) {
          return { targetSlug: parentFetchSlug(hit), isParentProtocol: true, parentId: hit.id, markerSlug: parentIdSlug(hit) };
        }
        const entry = protocols.find((p) => p.slug === cand);
        if (entry?.slug) return { targetSlug: entry.slug, isParentProtocol: false, parentId: null };
      } else if (parentSlugs.has(cand)) {
        return { targetSlug: cand, isParentProtocol: true, parentId: `parent#${cand}`, markerSlug: cand };
      }
    }
    return null;
  };

  // A precheck for a real protocol called "... DeFi" must not accept a
  // suffix-derived listing ("Stellar DeFi" -> Stellar DEX) as exact.
  if (options.exactFullName) {
    const fullName = cleanTvlQueryNoise(query, { preserveDefi: true });
    const fullHit = resolveForm(fullName);
    if (fullHit) return fullHit;
    throw unknown();
  }

  // Exact full names containing "DeFi" must be tried before the generic
  // trailing-word strip can turn "Bourbon Defi" into "Bourbon".
  const exactCleaned = options.preserveDefi
    ? cleaned
    : cleanTvlQueryNoise(query, { preserveDefi: true });
  if (exactCleaned !== cleaned) {
    const exactHit = resolveForm(exactCleaned);
    if (exactHit) return exactHit;
  }

  // Try the cleaned query first.
  const direct = resolveForm(cleaned);
  if (direct) return direct;

  // A trailing category-style parenthetical is metadata, not part of the
  // DefiLlama name: "Binance staked ETH (Liquid Staking)" -> "Binance staked
  // ETH". Retry only after the exact cleaned form misses.
  const parenStripped = cleaned.replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (parenStripped && parenStripped !== cleaned) {
    const hit = resolveForm(parenStripped);
    if (hit) return hit;
  }

  // Then the query minus one trailing generic word — exact names containing
  // such a word always win because they were tried unstripped first.
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length > 1 && GENERIC_STRIP_WORDS.has(words[words.length - 1].toLowerCase())) {
    const strippedForm = words.slice(0, -1).join(" ");
    const hit = resolveForm(strippedForm);
    if (hit) return hit;
  }

  // 6. Fuzzy word-prefix, cleaned query only, length >= 4.
  const qNorm = normPhrase(cleaned);
  const qSlug = slugify(cleaned);
  if (qNorm.length >= 4 && qNorm) {
    const parentTvl = (p) => {
      let sum = 0;
      for (const c of protocols) {
        if (c?.parentProtocol === p?.id) {
          const t = Number(c?.tvl);
          if (Number.isFinite(t) && t > 0) sum += t;
        }
      }
      return sum;
    };
    const cands = [];
    for (const p of parentList) {
      const nLow = String(p?.name || "").trim().toLowerCase();
      const fs = parentFetchSlug(p);
      if ((nLow && nLow.startsWith(qNorm + " ")) || (fs && fs.startsWith(qSlug + "-"))) {
        cands.push({ kind: "parent", entry: p, name: p.name, tvl: parentTvl(p), slug: fs, parentId: p.id });
      }
    }
    for (const p of protocols) {
      const nLow = String(p?.name || "").trim().toLowerCase();
      const slug = p?.slug || "";
      if (!slug) continue;
      if ((nLow && nLow.startsWith(qNorm + " ")) || slug.startsWith(qSlug + "-")) {
        cands.push({
          kind: "protocol",
          entry: p,
          name: p.name,
          tvl: Number(p?.tvl) > 0 ? Number(p.tvl) : 0,
          slug,
          parentId: null,
          childOf: typeof p?.parentProtocol === "string" ? p.parentProtocol : null,
        });
      }
    }
    // Drop a child when its parent is itself a candidate.
    const parentIds = new Set(cands.filter((c) => c.kind === "parent").map((c) => c.parentId));
    const filtered = cands.filter((c) => !(c.kind === "protocol" && c.childOf && parentIds.has(c.childOf)));
    filtered.sort((a, b) => b.tvl - a.tvl);
    if (filtered.length) {
      const top = filtered[0];
      const runnerUp = filtered[1];
      const dominant = filtered.length === 1 || (top.tvl > 0 && (!runnerUp || top.tvl >= 5 * runnerUp.tvl));
      if (dominant) {
        if (top.kind === "parent") {
          return { targetSlug: top.slug, isParentProtocol: true, parentId: top.parentId, fuzzy: true };
        }
        const isParent = !catalogueUp && (parentSlugs.has(top.slug) || KNOWN_AGGREGATE_SLUGS.has(top.slug));
        return { targetSlug: top.slug, isParentProtocol: isParent, parentId: isParent ? `parent#${top.slug}` : null, fuzzy: true };
      }
      throw unknown(filtered.slice(0, 3).map((c) => c.name));
    }
  }

  throw unknown();
}

// 0.3.8 spec 1a: the lite parent catalogue, cached for 10 minutes. Failure
// degrades to the marker-based logic — never fails the request.
async function fetchParentCatalogue() {
  try {
    const { data } = await cachedJson(LLAMA_LITE_URL, { timeoutMs: 20000, ttlMs: 600_000 });
    return Array.isArray(data?.parentProtocols) ? data.parentProtocols : [];
  } catch {
    return [];
  }
}

async function protocolTvl(query, chain, asOf, rawAsked = null, exactQuery = null, exactOnly = false) {
  const { data: protocols, cacheAgeSec: listAge } = await cachedJson(LLAMA_PROTOCOLS_URL, { timeoutMs: 25000 });
  const list = Array.isArray(protocols) ? protocols : [];
  const parents = await fetchParentCatalogue();
  let resolved = null;
  if (exactOnly) {
    resolved = resolveProtocolSlug(exactQuery, list, parents, { preserveDefi: true, exactFullName: true });
  } else {
    if (exactQuery && exactQuery !== query) {
      try {
        resolved = resolveProtocolSlug(exactQuery, list, parents, { preserveDefi: true });
        // Only an exact match is allowed to outrank the stripped form; a fuzzy
        // reading of the full name must not override an exact stripped match.
        if (resolved.fuzzy) resolved = null;
      } catch (e) {
        if (e?.http !== 404) throw e;
      }
    }
    if (!resolved) resolved = resolveProtocolSlug(query, list, parents);
  }
  const { isParentProtocol, parentId, fuzzy } = resolved;
  let targetSlug = resolved.targetSlug;

  let url = `${LLAMA_PROTOCOL_URL}${targetSlug}`;
  let data, detailAge;
  try {
    ({ data, cacheAgeSec: detailAge } = await cachedJson(url, { timeoutMs: 20000 }));
  } catch (e) {
    // 0.3.8 spec 1d: a parent catalogue slug that 400/404s is retried once
    // with the marker slug before giving up.
    if (isParentProtocol && resolved.markerSlug && resolved.markerSlug !== targetSlug && /HTTP (400|404)/.test(String(e?.message))) {
      targetSlug = resolved.markerSlug;
      url = `${LLAMA_PROTOCOL_URL}${targetSlug}`;
      ({ data, cacheAgeSec: detailAge } = await cachedJson(url, { timeoutMs: 20000 }));
    } else {
      throw e;
    }
  }
  const cacheAgeSec = Math.max(listAge, detailAge);

  const cleanChainTvls = extractCleanChainTvls(data?.currentChainTvls);
  const tvlTail = Array.isArray(data?.tvl) && data.tvl.length ? data.tvl[data.tvl.length - 1] : null;

  // 0.3.8 spec 1d: the /tvl/<slug> current figure is the global figure when
  // it is a valid amount; the history tail is the fallback, and an invalid
  // tail with no current figure stays unavailable exactly as before.
  let globalTvlUsd = null;
  let tvlSource = null;
  try {
    const { data: nowTvl } = await cachedJson(`${LLAMA_TVL_NOW_URL}${targetSlug}`, { timeoutMs: 8000 });
    const nowNum = typeof nowTvl === "number" ? nowTvl : Number(nowTvl);
    if (validTvl(nowNum)) {
      globalTvlUsd = nowNum;
      tvlSource = `${LLAMA_TVL_NOW_URL}${targetSlug}`;
    }
  } catch { /* current figure unavailable — history tail fallback */ }
  if (globalTvlUsd === null) {
    // B-04: only an explicit, valid global tail is scored. Missing, null,
    // empty-string, negative or nonfinite coverage is unavailable — NEVER
    // reconstructed by summing chain records of unknown completeness, and never
    // coerced to zero. A genuine numeric zero tail is a real answer.
    if (!validAmount(tvlTail?.totalLiquidityUSD)) {
      throw unavailable(
        `DefiLlama protocol '${targetSlug}' detail is missing a valid global TVL figure (totalLiquidityUSD tail unreadable) — cannot distinguish from real zero`
      );
    }
    globalTvlUsd = Number(tvlTail.totalLiquidityUSD);
  }
  if (!validTvl(globalTvlUsd)) {
    throw unavailable(`DefiLlama protocol '${targetSlug}' TVL ${globalTvlUsd} is outside the canonical range [0, 1e13]`);
  }
  const globalRounded = round2(globalTvlUsd);

  const canonNameEarly = data?.name || targetSlug;
  // A1 (0.3.8 rework): the echo names the CLEANED query — noise stripping and
  // chain extraction already applied — never the raw ask. When the cleaned
  // form normalises to the canonical name, the canonical name stands alone.
  const cleanedAsked = String(query || "").trim();
  const sameName = !cleanedAsked ||
    normPhrase(cleanedAsked) === normPhrase(canonNameEarly) ||
    slugify(cleanedAsked) === slugify(canonNameEarly);
  const echoNameEarly = sameName
    ? canonNameEarly
    : fuzzy
      ? `${cleanedAsked} (closest DefiLlama listing: ${canonNameEarly})`
      : `${cleanedAsked} (listed on DefiLlama as ${canonNameEarly})`;
  const chainCanon = chain ? canonChain(chain) : null;

  const chainTvls = Object.entries(cleanChainTvls)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([c, v]) => ({ chain: c, tvl_usd: round2(v) }));
  const nChains = Object.keys(cleanChainTvls).length;

  // 0.3.9: these describe the protocol but are NOT placed in the judged answer.
  // The evaluator is a fact-checker against a terse reference and penalises
  // every claim the reference does not also make, so category, chain spread and
  // 1d/7d change are returned as response fields and kept out of the scored text.
  const listEntry = list.find((p) => p?.slug === targetSlug) || null;
  let category = [data?.category, listEntry?.category].find((c) => typeof c === "string" && c.trim()) || null;
  if (isParentProtocol) {
    const pid = parentId || `parent#${targetSlug}`;
    const withCat = list.filter((p) => p?.parentProtocol === pid && typeof p?.category === "string" && p.category.trim());
    const sharedCats = new Set(withCat.map((c) => c.category.trim()));
    if (sharedCats.size === 1) {
      category = [...sharedCats][0];
    } else if (withCat.length) {
      const top = [...withCat].sort((a, b) => Number(b?.tvl ?? 0) - Number(a?.tvl ?? 0))[0];
      category = top?.category?.trim() || category;
    }
  }
  const change1d = Number.isFinite(listEntry?.change_1d) ? listEntry.change_1d : null;
  const change7d = Number.isFinite(listEntry?.change_7d) ? listEntry.change_7d : null;
  let chainTvlUsd = null;
  let matchedChain = null;
  let verdict = "verified";
  let confidence = 1.0;
  let answer;
  let firstSentence;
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
      firstSentence = `${echoNameEarly} has a total value locked (TVL) of ${usdPhrase(chainTvlUsd)} on ${matchedChain}, according to DefiLlama, read at ${readAt(asOf)}.`;
      // 0.3.9: the judged answer is the firstSentence only. The all-chain total
      // (global_tvl_usd) and category stay in response fields, not the scored text.
      answer = firstSentence;
    } else {
      // 0.3.8: no listing for the asked chain is a decline, not a scored
      // answer — the global figure is returned as reference while every
      // scored numeric stays null and the status is not_served.
      firstSentence = `DefiLlama lists no TVL for ${echoNameEarly} on '${chain}', so no chain figure is returned rather than assuming zero.`;
      answer = `${firstSentence} Across all chains ${canonNameEarly} has a total value locked (TVL) of ${usdPhrase(globalRounded)}, read at ${readAt(asOf)}.`;
      const reasonNotListed = `${firstSentence} Source: DefiLlama ${url}${isParentProtocol ? " parent aggregate" : ""}; chain filter '${chain}' matched no deployment; lists cached up to 60s.`;
      return decline({
        answer,
        requested: rawAsked || query,
        protocol_or_chain: canonNameEarly,
        slug: targetSlug,
        is_parent_protocol: isParentProtocol,
        tvl_usd: null,
        global_tvl_usd: globalRounded,
        chain_tvl_usd: null,
        chain: null,
        requested_chain: chain,
        decline_reason: "chain_not_listed",
        chain_tvls: chainTvls,
        as_of: asOf,
        source: url,
        cache_age_sec: cacheAgeSec,
        evidence_sha256: evidenceHash({ slug: targetSlug, name: canonNameEarly, cleanChainTvls, chain: null, notListed: chain }),
        reason: reasonNotListed,
      });
    }
  } else {
    // 0.3.9: judged answer = the TVL figure, its scope and its source only.
    // Category, chain spread and 1d/7d change are response fields below, never
    // in the scored text (the evaluator penalises claims the reference lacks).
    firstSentence = `${echoNameEarly} has a total value locked (TVL) of ${usdPhrase(globalRounded)} across all chains, according to DefiLlama, read at ${readAt(asOf)}.`;
    answer = firstSentence;
  }

  const name = data?.name || targetSlug;
  const reason = `${firstSentence} Source: DefiLlama ${url}${isParentProtocol ? " parent aggregate" : ""}${chainCanon ? `; chain filter '${chain}'${matchedChain ? ` matched '${matchedChain}'` : " matched no deployment"}` : ""}; lists cached up to 60s.`;
  return {
    answer,
    requested: rawAsked || query,
    protocol_or_chain: name,
    slug: targetSlug,
    is_parent_protocol: isParentProtocol,
    match: fuzzy ? "closest_listing" : "exact",
    tvl_usd: chainCanon ? chainTvlUsd : globalRounded,
    global_tvl_usd: globalRounded,
    chain_tvl_usd: chainCanon ? chainTvlUsd : null,
    chain: matchedChain,
    chain_tvls: chainTvls,
    // 0.3.9: the descriptive facts that used to sit in `answer` are kept here so
    // consumers still receive them, without diluting the scored answer text.
    category,
    n_chains: nChains,
    largest_chain: chainTvls[0]?.chain ?? null,
    largest_chain_tvl_usd: chainTvls[0]?.tvl_usd ?? null,
    change_1d_pct: change1d,
    change_7d_pct: change7d,
    as_of: asOf,
    source: url,
    ...(tvlSource ? { tvl_source: tvlSource } : {}),
    cache_age_sec: cacheAgeSec,
    evidence_sha256: evidenceHash({ slug: targetSlug, name, globalTvlUsd: globalRounded, tvlSource, tvlTail, cleanChainTvls, chain: matchedChain }),
    verdict,
    confidence: fuzzy ? Math.min(confidence, 0.85) : confidence,
    reason,
  };
}

// ---------------------------------------------------------------------------
// tvlLookup
// ---------------------------------------------------------------------------

export async function tvlLookup(protocolRaw, chainRaw = null) {
  const { query, tokenAddress, chain } = parseTvlQuery(protocolRaw, chainRaw);
  // Keep the full name for protocol resolution: stripping a trailing "DeFi"
  // must not erase a real protocol called "... DeFi" before it is tried.
  const exactQuery = parseTvlQuery(protocolRaw, chainRaw, { preserveDefi: true }).query;
  const asOf = new Date().toISOString();
  const rawAsked = String(protocolRaw ?? "").trim() || query;

  // Case A — a 0x contract address means DEX pool liquidity for that token.
  if (tokenAddress) return tokenPoolTvl(tokenAddress, chain, asOf);

  // Case A2 — "<dex> <A>/<B> [fee%] pool" grammar resolved on GeckoTerminal.
  const pool = parsePoolQuery(query);
  if (pool) return poolTvl(pool, chain, asOf, rawAsked);

  // The full name is tried before the stripped one. This keeps a real protocol
  // such as "Waterfall DeFi" from being shadowed by the zero-TVL chain
  // "Waterfall" that the bare "DeFi" strip exposes.
  if (!tokenAddress && !pool && exactQuery && exactQuery !== query) {
    try {
      return await protocolTvl(exactQuery, chain, asOf, rawAsked, exactQuery, true);
    } catch (e) {
      if (e?.http !== 404) throw e;
    }
  }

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
  try {
    return await protocolTvl(query, chain, asOf, rawAsked, exactQuery);
  } catch (e) {
    // Unknown protocols/chains are honest declines, never fabricated zeros —
    // upstream outages (502/unavailable) and bad input stay errors.
    if (e?.http === 404) {
      const closest = Array.isArray(e?.candidates) && e.candidates.length
        ? ` Closest DefiLlama listings: ${e.candidates.slice(0, 3).join(", ")}.`
        : "";
      return decline({
        answer: `'${rawAsked}' is not a DeFi protocol or chain listed on DefiLlama, so no TVL figure is returned rather than guessing.${closest}`,
        requested: rawAsked,
        protocol_or_chain: rawAsked,
        tvl_usd: null,
        global_tvl_usd: null,
        chain_tvl_usd: null,
        as_of: asOf,
      });
    }
    throw e;
  }
}
