// solana.mjs — Solana wallet balances (0.3.5).
// Native SOL via JSON-RPC getBalance; USDC/USDT SPL balances via
// getTokenAccountsByOwner (jsonParsed) summed across all token accounts.
// Solana has no EVM block pinning semantics here — slot context is reported
// and block_pinned stays false.

import { rpcCall, evidenceHash } from "./rpc.mjs";
import { decline } from "./scope.mjs";

export const SOLANA_RPCS = [
  "https://api.mainnet-beta.solana.com",
  "https://solana-rpc.publicnode.com",
];

export const SPL_MINTS = {
  USDC: { mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", decimals: 6 },
  USDT: { mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", decimals: 6 },
};

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isSolanaAddress = (s) => BASE58_RE.test(String(s || "").trim());

export function formatDecimal(rawBigInt, decimals) {
  const raw = BigInt(rawBigInt);
  const dec = Math.max(0, decimals | 0);
  if (dec === 0) return raw.toString();
  const base = 10n ** BigInt(dec);
  const whole = raw / base;
  const frac = (raw % base).toString().padStart(dec, "0").replace(/0+$/, "");
  return whole.toString() + (frac ? `.${frac}` : "");
}

/**
 * Native SOL balance. Returns the wallet-shaped result object.
 */
export async function solanaNativeBalance(address) {
  const res = await rpcCall(SOLANA_RPCS, "getBalance", [address], { timeoutMs: 8000 });
  const lamports = BigInt(res.result?.value ?? 0);
  const slot = res.result?.context?.slot ?? null;
  const sol = Number(lamports) / 1e9;
  const exact = formatDecimal(lamports, 9);
  const asOf = new Date().toISOString();
  return {
    answer: `Balance of ${address} on Solana: ${exact} SOL${slot != null ? ` at slot ${slot}` : ""}.`,
    address,
    chain: "solana",
    balance: sol,
    balance_str: exact,
    balance_raw: lamports.toString(),
    balance_exact: exact,
    token_symbol: "SOL",
    token_address: null,
    decimals: 9,
    block_number: slot,
    block_pinned: false,
    attempted_block_number: null,
    slot,
    as_of: asOf,
    source: res.endpoint,
    evidence_sha256: evidenceHash({ chain: "solana", address, slot, lamports: lamports.toString() }),
    verdict: "verified",
    confidence: 0.9,
    reason: `Solana JSON-RPC getBalance at slot context ${slot ?? "unknown"}; Solana slots are not pinnable block heights, so block_pinned is false. 1 SOL = 1e9 lamports.`,
  };
}

/**
 * SPL token balance summed across all token accounts of one mint.
 */
export async function solanaSplBalance(address, symbol) {
  const meta = SPL_MINTS[symbol];
  const res = await rpcCall(
    SOLANA_RPCS,
    "getTokenAccountsByOwner",
    [address, { mint: meta.mint }, { encoding: "jsonParsed" }],
    { timeoutMs: 8000 }
  );
  const accounts = Array.isArray(res.result?.value) ? res.result.value : [];
  let raw = 0n;
  let decimals = meta.decimals;
  for (const acc of accounts) {
    const ta = acc?.account?.data?.parsed?.info?.tokenAmount;
    if (ta && typeof ta.amount === "string" && /^\d+$/.test(ta.amount)) {
      raw += BigInt(ta.amount);
      if (Number.isInteger(ta.decimals)) decimals = ta.decimals;
    }
  }
  const exact = formatDecimal(raw, decimals);
  const num = Number(exact);
  const slot = res.result?.context?.slot ?? null;
  const asOf = new Date().toISOString();
  return {
    answer: `Balance of ${address} in ${symbol} on Solana: ${exact} ${symbol} across ${accounts.length} token account(s)${slot != null ? ` at slot ${slot}` : ""}.`,
    address,
    chain: "solana",
    balance: num,
    balance_str: exact,
    balance_raw: raw.toString(),
    balance_exact: exact,
    token_symbol: symbol,
    token_address: meta.mint,
    decimals,
    block_number: slot,
    block_pinned: false,
    attempted_block_number: null,
    slot,
    token_accounts: accounts.length,
    as_of: asOf,
    source: res.endpoint,
    evidence_sha256: evidenceHash({ chain: "solana", address, mint: meta.mint, slot, raw: raw.toString(), accounts: accounts.length }),
    verdict: "verified",
    confidence: 0.9,
    reason: `Solana JSON-RPC getTokenAccountsByOwner (jsonParsed) summed over ${accounts.length} SPL account(s) of mint ${meta.mint}; slot context is not a pinned block.`,
  };
}

/** Honest decline for SPL symbols this deployment does not serve. */
export function solanaTokenDecline(address, symbol, asOf = new Date().toISOString()) {
  return decline({
    answer: `SPL token '${symbol}' on Solana is not served: this deployment verifies native SOL plus USDC and USDT (mints EPjFWdd5…TDt1v / Es9vMFrz…wNYB) only. No balance is returned rather than guessing.`,
    address,
    chain: "solana",
    balance: null,
    token_symbol: symbol,
    as_of: asOf,
  });
}
