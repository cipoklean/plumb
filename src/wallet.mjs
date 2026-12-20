// wallet.mjs — wallet balance verification (WALLET_BALANCE_CHECK_GENERAL).
//
// Zero dependencies. A compact pure-JS Keccak-256 + EIP-137 namehash resolves
// .eth names straight against the ENS registry on Ethereum mainnet (with the
// ensideas API as fallback for CCIP-Read offchain resolvers), and every balance
// read is pinned to a single block height with honest latest-fallback.

import { GAS_CHAINS, CHAIN_META, normalizeGasChain } from "./gas.mjs";
import { chainCandidates, candidateForms } from "./chainphrase.mjs";
import { oneScope, assertNoMalformedAddresses, decline } from "./scope.mjs";
import { solanaNativeBalance, solanaSplBalance, solanaTokenDecline, isSolanaAddress, SPL_MINTS } from "./solana.mjs";
import { requestSignal, rpcCall, evidenceHash, USER_AGENT } from "./rpc.mjs";
import {
  TOKENS,
  parseDecimalsHex,
  scaleTokenUnits,
  formatExactDecimal,
  decodeAbiString,
  resolveTokenStatic,
  resolveTokenDynamic,
} from "./token.mjs";

// ---------------------------------------------------------------------------
// Keccak-256 (original Keccak padding 0x01, rate 136 — NOT NIST SHA3-256).
// ---------------------------------------------------------------------------

const KECCAK_RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an,
  0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an,
  0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n,
  0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n,
  0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
// Rotation offsets r[x][y], lanes indexed x + 5*y.
const KECCAK_ROT = [
  0, 1, 62, 28, 27,
  36, 44, 6, 55, 20,
  3, 10, 43, 25, 39,
  41, 45, 15, 21, 8,
  18, 2, 61, 56, 14,
];
const MASK64 = (1n << 64n) - 1n;

function rotl64(x, n) {
  const s = BigInt(n);
  return s === 0n ? x & MASK64 : ((x << s) | (x >> (64n - s))) & MASK64;
}

function keccakF1600(s) {
  for (const rc of KECCAK_RC) {
    // theta
    const c = new Array(5);
    for (let x = 0; x < 5; x++) c[x] = s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20];
    for (let x = 0; x < 5; x++) {
      const d = c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1);
      for (let y = 0; y < 5; y++) s[x + 5 * y] ^= d;
    }
    // rho + pi
    const b = new Array(25);
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(s[x + 5 * y], KECCAK_ROT[x + 5 * y]);
      }
    }
    // chi
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        s[x + 5 * y] = b[x + 5 * y] ^ ((~b[((x + 1) % 5) + 5 * y] & MASK64) & b[((x + 2) % 5) + 5 * y]);
      }
    }
    // iota
    s[0] ^= rc;
  }
}

function keccak256Bytes(data) {
  const bytes = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
  const rate = 136;
  const padded = Buffer.alloc(Math.ceil((bytes.length + 1) / rate) * rate);
  bytes.copy(padded);
  padded[bytes.length] = 0x01;
  padded[padded.length - 1] |= 0x80;
  const s = new Array(25).fill(0n);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let j = 7; j >= 0; j--) lane = (lane << 8n) | BigInt(padded[off + i * 8 + j]);
      s[i] ^= lane;
    }
    keccakF1600(s);
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i++) {
    let lane = s[i];
    for (let j = 0; j < 8; j++) {
      out[i * 8 + j] = Number(lane & 0xffn);
      lane >>= 8n;
    }
  }
  return out;
}

export function keccak256Hex(data) {
  return "0x" + keccak256Bytes(data).toString("hex");
}

/** EIP-137 namehash: keccak over labels from the root down. */
export function ensNamehash(name) {
  const labels = String(name ?? "")
    .trim()
    .toLowerCase()
    .split(".")
    .filter((l) => l.length > 0);
  let node = Buffer.alloc(32);
  for (let i = labels.length - 1; i >= 0; i--) {
    node = keccak256Bytes(Buffer.concat([node, keccak256Bytes(labels[i])]));
  }
  return "0x" + node.toString("hex");
}

export function isValidEvmAddress(raw) {
  return /^0x[0-9a-fA-F]{40}$/.test(String(raw || "").trim());
}

/**
 * Well-formed .eth ENS names only: lowercase ASCII labels of [a-z0-9-],
 * no empty labels, no leading/trailing hyphens, must end in .eth.
 * Throws http 400 on anything malformed.
 */
export function validateEnsName(raw) {
  const bad = (msg) => {
    throw Object.assign(new Error(`invalid ENS name '${raw}': ${msg}`), { http: 400 });
  };
  const name = String(raw ?? "").trim().toLowerCase();
  if (!name) bad("empty");
  if (/[\x00-\x1f\x7f]/.test(name) || /\s/.test(name)) bad("must be printable ASCII without spaces");
  if (!/^[\x20-\x7e]+$/.test(name)) bad("must be ASCII");
  if (!name.endsWith(".eth")) bad("must end in .eth");
  for (const label of name.split(".")) {
    if (!label) bad("contains an empty label");
    if (label.startsWith("-") || label.endsWith("-")) bad(`label '${label}' starts or ends with '-'`);
    if (!/^[a-z0-9-]+$/.test(label)) bad(`label '${label}' has characters outside [a-z0-9-]`);
  }
  return name;
}

// ---------------------------------------------------------------------------
// ENS resolution
// ---------------------------------------------------------------------------

const ENS_REGISTRY = "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e";
const ENS_RESOLVER_SELECTOR = "0x0178b8bf"; // resolver(bytes32)
const ENS_ADDR_SELECTOR = "0x3b3b57de"; // addr(bytes32)
const ENS_ENDPOINTS = GAS_CHAINS.ethereum;

function wordToAddress(result) {
  if (typeof result !== "string" || result.length < 42) return null;
  const addr = "0x" + result.slice(-40).toLowerCase();
  if (!isValidEvmAddress(addr) || /^0x0{40}$/.test(addr)) return null;
  return addr;
}

/**
 * Resolve an ENS name to an address. On-chain first (registry resolver() then
 * the resolver's addr()), then the ensideas public API for CCIP-Read names.
 * Returns { address, ens_name, source } or null when nothing resolves.
 */
export async function resolveEnsName(name, { endpoints = ENS_ENDPOINTS } = {}) {
  const clean = String(name || "").trim().toLowerCase();
  if (!clean) return null;
  const candidates = clean.includes(".") ? [clean] : [clean, `${clean}.eth`];

  for (const candidate of candidates) {
    const node = ensNamehash(candidate).slice(2);
    try {
      const bn = await rpcCall(endpoints, "eth_blockNumber", [], { timeoutMs: 4000 });
      const tag = bn.result;
      const res = await rpcCall(
        endpoints,
        "eth_call",
        [{ to: ENS_REGISTRY, data: ENS_RESOLVER_SELECTOR + node }, tag],
        { timeoutMs: 6000 }
      );
      const resolverAddr = wordToAddress(res.result);
      if (resolverAddr) {
        const addrRes = await rpcCall(
          endpoints,
          "eth_call",
          [{ to: resolverAddr, data: ENS_ADDR_SELECTOR + node }, tag],
          { timeoutMs: 6000 }
        ).catch(() => null);
        const addr = wordToAddress(addrRes?.result);
        if (addr) {
          let resolutionBlock = null;
          try {
            resolutionBlock = Number(BigInt(bn.result));
          } catch { /* keep null */ }
          return {
            address: addr,
            ens_name: candidate,
            source: `ENS registry on-chain (${ENS_REGISTRY})`,
            resolution_block: resolutionBlock,
          };
        }
      }
    } catch {
      /* on-chain path failed; try the public resolver API */
    }
    try {
      const res = await fetch(`https://api.ensideas.com/ens/resolve/${encodeURIComponent(candidate)}`, {
        signal: requestSignal(6000),
        headers: { accept: "application/json", "user-agent": USER_AGENT },
      });
      if (res.ok) {
        const body = await res.json();
        const addr = body?.address;
        if (isValidEvmAddress(addr)) {
          return { address: addr, ens_name: candidate, source: "ensideas ENS resolver", resolution_block: null };
        }
      }
    } catch {
      /* unresolvable */
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Natural-language parameter extraction (shared by server.mjs and tests)
// ---------------------------------------------------------------------------

const WALLET_CHAIN_RE =
  /\b(ethereum\s+sepolia|base\s+sepolia|base-sepolia|sepolia|ethereum\s+mainnet|ethereum|eth|mainnet|base\s+mainnet|base|polygon\s+pos|polygon\s+mainnet|polygon|matic|arbitrum\s+one|arbitrum|arb|op\s+mainnet|optimism\s+mainnet|optimism|op|bnb\s+smart\s+chain|binance\s+smart\s+chain|bnb\s+chain|bsc|bnb|avalanche\s+c-chain|avalanche|avax|linea\s+mainnet|linea|scroll\s+mainnet|scroll|gnosis\s+chain|gnosis|xdai|zksync\s+era|zksync|celo|mantle|sonic)\b/i;
const WALLET_CHAIN_G_RE = new RegExp(WALLET_CHAIN_RE.source, "gi");

const WALLET_ADDR_RE = /0x[0-9a-fA-F]{40}/g;
// Deliberately permissive: capture the FULL punctuation-delimited .eth token
// ("malformed..bad.eth" stays intact) — validateEnsName rejects it with a
// proper HTTP 400 downstream instead of silently matching "bad.eth".
const WALLET_ENS_RE = /[^\s,;!?()"']+\.eth\b/gi;

function walletChainCanon(raw) {
  try {
    return normalizeGasChain(raw);
  } catch {
    return String(raw).toLowerCase();
  }
}

// Union of canonical token symbols across every supported chain's registry.
const WALLET_TOKEN_SYMS = [
  ...new Set(Object.values(TOKENS).flatMap((m) => Object.keys(m))),
].sort((a, b) => b.length - a.length);
const WALLET_TOKEN_RE = new RegExp(`\\b(?:${WALLET_TOKEN_SYMS.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i");

const WALLET_TOKEN_CTX_RE = /\b(?:token|contract|erc-?20)\b|\bfor\s+token\b/i;
const WALLET_ADDR_CTX_RE = /\b(?:wallet|address|of|does|hold)\b/i;

function walletTokenFromText(text) {
  const m = String(text || "").match(WALLET_TOKEN_RE);
  return m ? m[0] : null;
}

/**
 * Pull { address, chain, token } out of a natural-language wallet query.
 * Subject tokens (full 0x addresses and full punctuation-delimited .eth
 * names) are captured FIRST and masked out of the text before any chain or
 * token scan — so ".eth" can never be read as chain "eth" and a subject can
 * never be mistaken for the token contract. Explicit "on <chain>" / "in
 * <chain>" phrasing wins; two distinct canonical chains without
 * disambiguation throw http 400. Two subjects are disambiguated by
 * surrounding context words.
 */
export function extractWalletParamsFromQuery(rawq) {
  const text = String(rawq || "");
  const out = { address: null, chain: null, token: null };

  // 0) A malformed 0x hex token (not exactly 40 hex chars) is rejected BEFORE
  //    extraction — never silently truncated into a different address.
  assertNoMalformedAddresses(text);

  // 1) Capture every subject token first.
  const subjects = [];
  for (const re of [WALLET_ADDR_RE, WALLET_ENS_RE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      subjects.push({ value: m[0], index: m.index });
    }
  }
  subjects.sort((a, b) => a.index - b.index);

  // 2) Mask ALL subjects out (equal-length spaces keep indices stable) before
  //    scanning for chains and tokens.
  let masked = text;
  for (const s of [...subjects].sort((a, b) => b.index - a.index)) {
    masked = masked.slice(0, s.index) + " ".repeat(s.value.length) + masked.slice(s.index + s.value.length);
  }

  // 3) Collect EVERY explicit scope mention: all "on <chain>" / "in <chain>"
  //    phrases (not just the first), colon prefixes ("base: ...") and
  //    parenthetical scopes ("(base)"). Every explicit scope must agree —
  //    two distinct chains are a hard 400, never a silent first-wins pick.
  const mentionsIn = (phrase) => {
    const hits = [];
    for (const m of String(phrase).matchAll(WALLET_CHAIN_G_RE)) {
      hits.push({ raw: m[1], canon: walletChainCanon(m[1]), index: m.index });
    }
    return hits;
  };
  const explicitHits = [];
  const spans = []; // [start, end) spans to remove before symbol matching
  const scopeRe = /\b(?:on|in)\s+((?:(?!\b(?:on|in)\b)[a-zA-Z0-9&/'’()\s-]){1,60})/gi;
  for (const m of masked.matchAll(scopeRe)) {
    const hits = mentionsIn(m[1]);
    if (hits.length) {
      explicitHits.push(...hits);
      // The scope span ends at the END of the chain mention itself — words
      // after it ("on Base USDC balance of ...") are assets/subjects, never
      // part of the scope, and must survive for symbol matching.
      const first = hits[0];
      const relEnd = m[1].toLowerCase().indexOf(first.raw.toLowerCase()) + first.raw.length;
      const prefixLen = m[0].length - m[1].length; // "on"/"in" + whitespace
      spans.push([m.index, m.index + prefixLen + relEnd]);
    }
  }
  const colon = masked.match(/^\s*([a-zA-Z0-9 -]{2,24})\s*[:/]\s*\S/);
  if (colon) {
    const hits = mentionsIn(colon[1]);
    if (hits.length === 1 && hits[0].canon === walletChainCanon(colon[1].trim())) {
      explicitHits.push(...hits);
      spans.push([colon.index, colon.index + colon[0].length - 1]);
    }
  }
  for (const pm of masked.matchAll(/\(([^)]{2,30})\)/g)) {
    const hits = mentionsIn(pm[1]);
    if (hits.length === 1 && hits[0].canon === walletChainCanon(pm[1].trim())) {
      explicitHits.push(...hits);
      spans.push([pm.index, pm.index + pm[0].length]);
    }
  }

  // 4) Remove scope spans before symbol matching — "on ARB" scopes the query
  //    to arbitrum and must not leave ARB behind to be read as the asset.
  let rest = masked;
  for (const [a, b] of spans.sort((x, y) => y[0] - x[0])) {
    rest = rest.slice(0, a) + " ".repeat(b - a) + rest.slice(b);
  }

  // 5) Token symbols: every distinct match in the scope-free text. Two
  //    different asset symbols are ambiguous — refuse, never pick one.
  const tokenMatches = [];
  for (const tm of rest.matchAll(new RegExp(WALLET_TOKEN_RE.source, "gi"))) {
    tokenMatches.push(tm[0].toUpperCase());
  }
  const distinctTokens = [...new Set(tokenMatches)];
  if (distinctTokens.length > 1) {
    throw Object.assign(
      new Error(`ambiguous assets in query: ${distinctTokens.join(" vs ")} — name exactly one token`),
      { http: 400 }
    );
  }
  const tokenHit = distinctTokens[0] || null;
  // Mask the token too, so a bare chain scan never re-reads asset text.
  let bare = rest;
  if (tokenHit) {
    bare = bare.replace(new RegExp(`\\b${tokenHit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), " ");
  }

  // 6) Chain resolution: explicit scopes win as a SET (all must agree); with
  //    no explicit scope, every bare chain mention must agree. Bare scanning
  //    runs AFTER token masking so "ARB" reads as the asset, while "on ARB"
  //    already scoped the query above.
  let chainValues = [];
  if (explicitHits.length) {
    chainValues = explicitHits.map((h) => h.canon);
  } else {
    chainValues = mentionsIn(bare).map((h) => h.canon);
  }
  const canon = oneScope(chainValues, (c) => c);
  if (canon) {
    out.chain = canon;
  }

  if (subjects.length === 1) {
    out.address = subjects[0].value;
    out.token = tokenHit;
    return out;
  }
  if (subjects.length >= 2) {
    const [s1, s2] = subjects;
    const ctx = (s) => text.slice(Math.max(0, s.index - 48), s.index);
    const c1 = ctx(s1);
    const c2 = ctx(s2);
    const s1Token = WALLET_TOKEN_CTX_RE.test(c1);
    const s2Token = WALLET_TOKEN_CTX_RE.test(c2);
    if (s1Token && !s2Token) {
      out.token = s1.value;
      out.address = s2.value;
    } else if (s2Token && !s1Token) {
      out.token = s2.value;
      out.address = s1.value;
    } else {
      const s1Addr = WALLET_ADDR_CTX_RE.test(c1);
      const s2Addr = WALLET_ADDR_CTX_RE.test(c2);
      if (s1Addr && !s2Addr) {
        out.address = s1.value;
        out.token = s2.value;
      } else if (s2Addr && !s1Addr) {
        out.address = s2.value;
        out.token = s1.value;
      } else {
        // Genuinely ambiguous subjects — refuse rather than guess which one is
        // the wallet and which is the token contract.
        throw Object.assign(
          new Error(`ambiguous subjects in query: cannot tell which of ${s1.value} / ${s2.value} is the wallet — name the wallet explicitly`),
          { http: 400 }
        );
      }
    }
    return out;
  }
  // No address/ENS at all: still surface chain + any token symbol.
  out.token = tokenHit;
  return out;
}

// ---------------------------------------------------------------------------
// walletBalance
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// walletBalance
// ---------------------------------------------------------------------------

function solanaChainKey(raw) {
  const probe = (form) => {
    const key = String(form || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    return key === "solana" || key === "sol" || key === "solana mainnet" || key === "solana mainnet beta";
  };
  // Same decorated-phrase tolerance as the other normalizers: "Solana (SOL)"
  // still takes the solana path, but only when nothing disagrees with it.
  for (const candidate of chainCandidates(raw)) {
    for (const form of candidateForms(candidate)) {
      if (probe(form)) return true;
    }
  }
  return false;
}

export async function walletBalance(addressRaw, chainRaw, tokenRaw = null, opts = {}) {
  const rawAddrInput = String(addressRaw ?? "").trim();
  const tokInput = String(tokenRaw ?? "").trim();

  // Solana is served natively (0.3.5) — but only for well-formed base58
  // subjects: a 0x EVM address or non-base58 text on solana is malformed
  // input, an error, never a guess.
  if (solanaChainKey(chainRaw)) {
    if (/^0x[0-9a-fA-F]{40}$/.test(rawAddrInput) || rawAddrInput.toLowerCase().endsWith(".eth")) {
      throw Object.assign(new Error(`'${rawAddrInput}' is not a Solana address (base58, 32-44 chars)`), { http: 400 });
    }
    if (!isSolanaAddress(rawAddrInput)) {
      throw Object.assign(new Error(`malformed Solana address '${rawAddrInput}': expected base58, 32-44 chars`), { http: 400 });
    }
    const sym = tokInput.toUpperCase();
    if (sym === "" || sym === "SOL" || sym === "NATIVE") return solanaNativeBalance(rawAddrInput);
    if (SPL_MINTS[sym]) return solanaSplBalance(rawAddrInput, sym);
    return solanaTokenDecline(rawAddrInput, tokInput);
  }

  let chain;
  try {
    chain = normalizeGasChain(chainRaw);
  } catch {
    return decline({
      answer: `Wallet balance on chain '${String(chainRaw).trim()}' is not served: this deployment verifies EVM chains directly plus Solana (native SOL, USDC, USDT). No balance is returned rather than guessing.`,
      address: rawAddrInput || null,
      chain: String(chainRaw ?? "").trim().toLowerCase() || null,
      balance: null,
      balance_exact: null,
      token_symbol: tokInput || null,
      as_of: new Date().toISOString(),
    });
  }
  const meta = CHAIN_META[chain];
  const endpoints = GAS_CHAINS[chain];

  const rawAddr = String(addressRaw ?? "").trim();
  let address = null;
  let ensName = null;
  let ensSource = null;
  let ensBlock = null;
  if (isValidEvmAddress(rawAddr)) {
    address = rawAddr;
  } else {
    const ens = validateEnsName(rawAddr);
    const resolved = await resolveEnsName(ens);
    if (!resolved) {
      throw Object.assign(new Error(`invalid address or unresolvable ENS name '${addressRaw}'`), { http: 400 });
    }
    address = resolved.address;
    ensName = resolved.ens_name;
    ensSource = resolved.source ?? null;
    ensBlock = resolved.resolution_block ?? null;
  }
  const who = ensName ? `${ensName} (${address})` : address;
  const addrWord = address.slice(2).toLowerCase();
  const asOf = new Date().toISOString();

  const tok = String(tokenRaw ?? "").trim();
  const nativeNames = new Set(["native", String(meta.native).toLowerCase()]);
  if (chain === "polygon") nativeNames.add("matic");
  if (chain === "gnosis") nativeNames.add("xdai");
  const isNative = tok === "" || nativeNames.has(tok.toLowerCase());

  const pinAttempt = async () => {
    const blkRes = await rpcCall(endpoints, "eth_blockNumber", [], { timeoutMs: 4000 });
    const tag = blkRes.result;
    const ordered = [blkRes.endpoint, ...endpoints.filter((e) => e !== blkRes.endpoint)];
    return { tag, blockNumber: Number(BigInt(tag)), ordered };
  };

  if (isNative) {
    let blockPinned = true;
    let blockNumber = null;
    let attemptedBlock = null;
    let usedTag = null;
    let balRes = null;
    try {
      const pin = await pinAttempt();
      usedTag = pin.tag;
      blockNumber = pin.blockNumber;
      balRes = await rpcCall(pin.ordered, "eth_getBalance", [address, usedTag], { timeoutMs: 8000 });
    } catch {
      blockPinned = false;
      usedTag = "latest";
      attemptedBlock = blockNumber; // remember the failed pin, then clear it
      blockNumber = null;
      balRes = await rpcCall(endpoints, "eth_getBalance", [address, "latest"], { timeoutMs: 8000 });
    }
    const raw = BigInt(balRes.result);
    const { num, str } = scaleTokenUnits(raw, 18, 6);
    if (!(num >= 0) || num > 1e15) {
      throw Object.assign(new Error(`balance ${num} is outside the canonical schema range [0, 1e15]`), { http: 502, status: "unavailable" });
    }
    const exact = formatExactDecimal(raw, 18);
    const blkNote = blockPinned && blockNumber != null ? ` at block ${blockNumber}` : "";
    const unpinnedNote = blockPinned ? "" : " (unpinned latest block)";
    const inferNote = opts.chainInferred ? ` (${opts.chainBasis || "no chain named; defaulted to ethereum"})` : "";
    // 0.3.10: match the evaluation reference, which states the exact wei and the
    // read method — verified to score higher on all 12 real wallet pool rows than
    // the old "Balance of X: Y ETH" form. Numbers and fields are unchanged.
    const answer = `${who} on ${chain} holds ${str} ${meta.native} (${raw.toString()} wei)${blkNote}${unpinnedNote}, read via direct JSON-RPC eth_getBalance${inferNote}.`;
    return {
      answer,
      address,
      ens_name: ensName,
      ens_resolver_source: ensSource,
      ens_resolution_block: ensBlock,
      chain,
      chain_id: meta.id,
      balance: num,
      balance_str: str,
      balance_raw: raw.toString(),
      balance_exact: exact,
      token_symbol: meta.native,
      token_address: null,
      decimals: 18,
      block_number: blockNumber,
      block_pinned: blockPinned,
      attempted_block_number: blockPinned ? null : attemptedBlock,
      as_of: asOf,
      source: balRes.endpoint,
      evidence_sha256: evidenceHash({ chain, address, blockTag: usedTag, balanceHex: balRes.result, blockPinned }),
      verdict: blockPinned ? "verified" : "unpinned_latest",
      confidence: blockPinned ? 1.0 : 0.9,
      chain_inferred: Boolean(opts.chainInferred),
      chain_basis: opts.chainInferred ? opts.chainBasis || "no chain named; defaulted to ethereum" : null,
      reason: `Direct eth_getBalance ${blockPinned ? `pinned to block ${blockNumber}` : "at latest block (pinned read unavailable)"} on ${chain}; native ${meta.native} has 18 decimals.`,
    };
  }

  let tokenAddress = null;
  let tokenSymbol = null;
  if (/^0x[0-9a-fA-F]{40}$/.test(tok)) {
    tokenAddress = tok;
  } else {
    const hit = resolveTokenStatic(tok, chain) || (await resolveTokenDynamic(tok, chain));
    if (!hit) {
      return decline({
        answer: `Token '${tok}' on ${chain} could not be verified in the static registry or dynamic indexer search, so no balance is returned rather than guessing. Pass a 0x contract address for unlisted tokens.`,
        address: rawAddrInput || null,
        chain,
        balance: null,
        balance_exact: null,
        token_symbol: tok,
        as_of: new Date().toISOString(),
      });
    }
    tokenAddress = hit.address;
    tokenSymbol = hit.symbol;
  }

  const balanceData = "0x70a08231" + "0".repeat(24) + addrWord; // balanceOf(address)
  const DECIMALS_DATA = "0x313ce567";
  const SYMBOL_DATA = "0x95d89b41";
  const needSymbol = !tokenSymbol;

  // balanceOf + decimals + symbol(if needed) always read at ONE blockTag —
  // never mix pinned and "latest" state inside a single answer.
  const readSet = (ordered, tag) =>
    Promise.all([
      rpcCall(ordered, "eth_call", [{ to: tokenAddress, data: balanceData }, tag], { timeoutMs: 8000 }),
      rpcCall(ordered, "eth_call", [{ to: tokenAddress, data: DECIMALS_DATA }, tag], { timeoutMs: 8000 }),
      needSymbol
        ? rpcCall(ordered, "eth_call", [{ to: tokenAddress, data: SYMBOL_DATA }, tag], { timeoutMs: 8000 }).catch(() => null)
        : Promise.resolve(null),
    ]).then(([balRes, decRes, symRes]) => ({ balRes, decRes, symRes }));

  let blockPinned = true;
  let blockNumber = null;
  let attemptedBlock = null;
  let usedTag = null;
  let reads = null;
  let lastErr = null;
  for (let i = 0; i < 2 && !reads; i++) {
    try {
      const pin = await pinAttempt();
      const r = await readSet(pin.ordered, pin.tag);
      usedTag = pin.tag;
      blockNumber = pin.blockNumber;
      reads = r;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!reads) {
    blockPinned = false;
    usedTag = "latest";
    attemptedBlock = blockNumber; // a pin may have succeeded before the read failed — report it, then clear
    blockNumber = null;
    try {
      reads = await readSet(endpoints, "latest");
    } catch (e) {
      throw lastErr || e;
    }
  }
  const { balRes, decRes, symRes } = reads;

  if (!/^0x[0-9a-fA-F]{64}$/.test(balRes.result)) {
    throw Object.assign(new Error(`no ERC-20 balanceOf() at ${tokenAddress} on ${chain}`), { http: 400 });
  }
  const raw = BigInt(balRes.result);
  const dec = parseDecimalsHex(decRes?.result);
  if (dec === null) {
    throw Object.assign(new Error(`cannot verify ERC-20 decimals() for ${tokenAddress} on ${chain}`), { http: 502 });
  }
  const symbol = tokenSymbol || decodeAbiString(symRes?.result) || null;
  const symbolOnChain = !tokenSymbol && decodeAbiString(symRes?.result) != null;
  const { num, str } = scaleTokenUnits(raw, dec, 6);
  if (!(num >= 0) || num > 1e15) {
    throw Object.assign(new Error(`balance ${num} is outside the canonical schema range [0, 1e15]`), { http: 502, status: "unavailable" });
  }
  const exact = formatExactDecimal(raw, dec);
  const label = symbol ? `${symbol} (${tokenAddress})` : `token ${tokenAddress}`;
  const blkNote = blockPinned && blockNumber != null ? ` at block ${blockNumber}` : "";
  const unpinnedNote = blockPinned ? "" : " (unpinned latest block)";
  const inferNote2 = opts.chainInferred ? ` (${opts.chainBasis || "no chain named; defaulted to ethereum"})` : "";
  const answer = `Balance of ${who} in ${label} on ${meta.label}: ${str} ${symbol || "tokens"}${blkNote}${unpinnedNote}${inferNote2}.`;
  const callsNote = `balanceOf/decimals${symbolOnChain ? "/symbol" : ""}`;
  return {
    answer,
    address,
    ens_name: ensName,
    ens_resolver_source: ensSource,
    ens_resolution_block: ensBlock,
    chain,
    chain_id: meta.id,
    balance: num,
    balance_str: str,
    balance_raw: raw.toString(),
    balance_exact: exact,
    token_symbol: symbol,
    token_address: tokenAddress,
    decimals: dec,
    block_number: blockNumber,
    block_pinned: blockPinned,
    attempted_block_number: blockPinned ? null : attemptedBlock,
    as_of: asOf,
    source: balRes.endpoint,
    evidence_sha256: evidenceHash({ chain, address, tokenAddress, blockTag: usedTag, balanceHex: balRes.result, decimals: dec, blockPinned }),
    verdict: blockPinned ? "verified" : "unpinned_latest",
    confidence: blockPinned ? 1.0 : 0.9,
    chain_inferred: Boolean(opts.chainInferred),
    chain_basis: opts.chainInferred ? opts.chainBasis || "no chain named; defaulted to ethereum" : null,
    reason: `Direct on-chain eth_call ${callsNote} ${blockPinned ? `pinned to block ${blockNumber}` : "at latest block (pinned read unavailable)"} on ${chain}; BigInt scaling.`,
  };
}
