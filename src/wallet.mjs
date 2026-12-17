// wallet.mjs — wallet balance verification (WALLET_BALANCE_CHECK_GENERAL).
//
// Zero dependencies. A compact pure-JS Keccak-256 + EIP-137 namehash resolves
// .eth names straight against the ENS registry on Ethereum mainnet (with the
// ensideas API as fallback for CCIP-Read offchain resolvers), and every balance
// read is pinned to a single block height with honest latest-fallback.

import { GAS_CHAINS, CHAIN_META, normalizeGasChain } from "./gas.mjs";
import { rpcCall, evidenceHash, USER_AGENT } from "./rpc.mjs";
import {
  parseDecimalsHex,
  scaleTokenUnits,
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
        if (addr) return { address: addr, ens_name: candidate, source: `ENS registry on-chain (${ENS_REGISTRY})` };
      }
    } catch {
      /* on-chain path failed; try the public resolver API */
    }
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(`https://api.ensideas.com/ens/resolve/${encodeURIComponent(candidate)}`, {
        signal: ctrl.signal,
        headers: { accept: "application/json", "user-agent": USER_AGENT },
      });
      clearTimeout(t);
      if (res.ok) {
        const body = await res.json();
        const addr = body?.address;
        if (isValidEvmAddress(addr)) {
          return { address: addr, ens_name: candidate, source: "ensideas ENS resolver" };
        }
      }
    } catch {
      /* unresolvable */
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// walletBalance
// ---------------------------------------------------------------------------

export async function walletBalance(addressRaw, chainRaw, tokenRaw = null) {
  const chain = normalizeGasChain(chainRaw);
  const meta = CHAIN_META[chain];
  const endpoints = GAS_CHAINS[chain];

  const blkRes = await rpcCall(endpoints, "eth_blockNumber", [], { timeoutMs: 4000 });
  const blockTag = blkRes.result;
  const blockNumber = Number(BigInt(blockTag));
  const ordered = [blkRes.endpoint, ...endpoints.filter((e) => e !== blkRes.endpoint)];

  let blockPinned = true;
  const pinned = async (data, to) => {
    try {
      return await rpcCall(ordered, "eth_call", [{ to, data }, blockTag], { timeoutMs: 8000 });
    } catch {
      blockPinned = false;
      return rpcCall(ordered, "eth_call", [{ to, data }, "latest"], { timeoutMs: 8000 });
    }
  };

  const rawAddr = String(addressRaw ?? "").trim();
  let address = null;
  let ensName = null;
  if (isValidEvmAddress(rawAddr)) {
    address = rawAddr;
  } else {
    const resolved = await resolveEnsName(rawAddr);
    if (!resolved) {
      throw Object.assign(new Error(`invalid address or unresolvable ENS name '${addressRaw}'`), { http: 400 });
    }
    address = resolved.address;
    ensName = resolved.ens_name;
  }
  const who = ensName ? `${ensName} (${address})` : address;
  const addrWord = address.slice(2).toLowerCase();
  const asOf = new Date().toISOString();

  const tok = String(tokenRaw ?? "").trim();
  const nativeNames = new Set(["native", String(meta.native).toLowerCase()]);
  if (chain === "polygon") nativeNames.add("matic");
  if (chain === "gnosis") nativeNames.add("xdai");
  const isNative = tok === "" || nativeNames.has(tok.toLowerCase());

  if (isNative) {
    const balRes = await rpcCall(ordered, "eth_getBalance", [address, blockTag], { timeoutMs: 8000 }).catch(async () => {
      blockPinned = false;
      return rpcCall(ordered, "eth_getBalance", [address, "latest"], { timeoutMs: 8000 });
    });
    const raw = BigInt(balRes.result);
    const { num, str } = scaleTokenUnits(raw, 18, 6);
    const answer = `Balance of ${who} on ${meta.label}: ${str} ${meta.native} at block ${blockNumber}.`;
    return {
      answer,
      address,
      ens_name: ensName,
      chain,
      chain_id: meta.id,
      balance: num,
      balance_str: str,
      balance_raw: raw.toString(),
      token_symbol: meta.native,
      token_address: null,
      decimals: 18,
      block_number: blockNumber,
      block_pinned: blockPinned,
      as_of: asOf,
      source: balRes.endpoint,
      evidence_sha256: evidenceHash({ chain, address, blockTag, balanceHex: balRes.result, blockPinned }),
      verdict: "verified",
      confidence: blockPinned ? 1.0 : 0.9,
      reason: `Direct eth_getBalance pinned to block ${blockNumber} on ${chain}; native ${meta.native} has 18 decimals.`,
    };
  }

  let tokenAddress = null;
  let tokenSymbol = null;
  if (/^0x[0-9a-fA-F]{40}$/.test(tok)) {
    tokenAddress = tok;
  } else {
    const hit = resolveTokenStatic(tok, chain) || (await resolveTokenDynamic(tok, chain));
    if (!hit) {
      throw Object.assign(
        new Error(`unknown token '${tokenRaw}' on ${chain}; pass a 0x contract address, symbol, or name`),
        { http: 400 }
      );
    }
    tokenAddress = hit.address;
    tokenSymbol = hit.symbol;
  }

  const balanceData = "0x70a08231" + "0".repeat(24) + addrWord; // balanceOf(address)
  const [balRes, decRes, symRes] = await Promise.all([
    pinned(balanceData, tokenAddress),
    pinned("0x313ce567", tokenAddress).catch(() => null), // decimals()
    tokenSymbol ? Promise.resolve(null) : pinned("0x95d89b41", tokenAddress).catch(() => null), // symbol()
  ]);
  if (!/^0x[0-9a-fA-F]{64}$/.test(balRes.result)) {
    throw Object.assign(new Error(`no ERC-20 balanceOf() at ${tokenAddress} on ${chain}`), { http: 400 });
  }
  const raw = BigInt(balRes.result);
  const dec = parseDecimalsHex(decRes?.result);
  if (dec === null) {
    throw Object.assign(new Error(`cannot verify ERC-20 decimals() for ${tokenAddress} on ${chain}`), { http: 502 });
  }
  const symbol = tokenSymbol || decodeAbiString(symRes?.result) || null;
  const { num, str } = scaleTokenUnits(raw, dec, 6);
  const label = symbol ? `${symbol} (${tokenAddress})` : `token ${tokenAddress}`;
  const answer = `Balance of ${who} in ${label} on ${meta.label}: ${str} ${symbol || "tokens"} at block ${blockNumber}.`;
  return {
    answer,
    address,
    ens_name: ensName,
    chain,
    chain_id: meta.id,
    balance: num,
    balance_str: str,
    balance_raw: raw.toString(),
    token_symbol: symbol,
    token_address: tokenAddress,
    decimals: dec,
    block_number: blockNumber,
    block_pinned: blockPinned,
    as_of: asOf,
    source: balRes.endpoint,
    evidence_sha256: evidenceHash({ chain, address, tokenAddress, blockTag, balanceHex: balRes.result, decimals: dec, blockPinned }),
    verdict: "verified",
    confidence: blockPinned ? 1.0 : 0.9,
    reason: `Direct on-chain eth_call balanceOf/decimals/symbol pinned to block ${blockNumber} on ${chain}${blockPinned ? "" : " (latest fallback)"}; BigInt scaling.`,
  };
}
