// chainphrase.mjs — shared decorated-chain-phrase resolver.
// Real node traffic decorates chain names: "BNB Smart Chain (BSC, chain 56)",
// "Polygon PoS (chain 137)", "OP Mainnet (Optimism)". One shared candidate
// builder feeds every chain normalizer: the whole string, the text before
// the first parenthesis, and each comma/semicolon/slash-separated item inside
// every parenthesis — each also tried with noise words (chain id, chain, id,
// network, mainnet, layer N, LN, #) peeled. Every resolvable candidate must
// agree on one chain; two different known chains are a conflict; descriptive
// parenthetical words that are not chains (Coinbase L2, L1, PoS) are ignored
// because they simply never resolve.

const NOISE_WORDS = new Set(["chain", "id", "network", "mainnet", "chainid", "#"]);

export function chainCandidates(raw) {
  const text = String(raw || "").trim();
  const out = [];
  const seen = new Set();
  const push = (s) => {
    const t = String(s ?? "").trim();
    const k = t.toLowerCase();
    if (t && !seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
  };
  push(text);
  if (text.includes("(")) push(text.slice(0, text.indexOf("(")));
  for (const m of text.matchAll(/\(([^()]*)\)/g)) {
    for (const item of m[1].split(/[,;/]+/)) push(item);
  }
  return out;
}

/**
 * The forms one candidate is tried under: the candidate itself, then the
 * noise-peeled form ("chain 56" -> "56", "chain id 42161" -> "42161"). Only
 * whole noise words are peeled — chain names and digits are never touched.
 */
export function candidateForms(candidate) {
  const out = [candidate];
  const norm = String(candidate || "")
    .toLowerCase()
    .replace(/^eip155:\s*/, "")
    .replace(/#/g, " ")
    .replace(/\blayer\s*\d+\b/g, " ")
    .replace(/\bl\d+\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const kept = norm
    .split(" ")
    .filter((w) => w && !NOISE_WORDS.has(w))
    .join(" ");
  if (kept && kept !== norm && !out.includes(kept)) out.push(kept);
  return out;
}

/**
 * Resolve a possibly-decorated chain phrase with a module-specific lookup.
 * tryResolve(form) must return the canonical chain name or null (never throw).
 * Returns { status: "ok", chain } | { status: "conflict", chains } | { status: "none" }.
 */
export function resolveChainPhrase(raw, tryResolve) {
  const found = new Map(); // canonical chain -> candidate that resolved
  const candidates = chainCandidates(raw);
  const hasParen = String(raw || "").includes("(");
  let headChain = null;
  candidates.forEach((candidate, i) => {
    for (const form of candidateForms(candidate)) {
      const resolved = tryResolve(form);
      if (resolved) {
        // candidates[1] is the text before the first parenthesis.
        if (hasParen && i === 1) headChain = resolved;
        if (!found.has(resolved)) found.set(resolved, candidate);
        break; // one hit per candidate is enough
      }
    }
  });
  // A named head chain is not contradicted by a short ticker-like aside:
  // "Base (ETH L2)" names Base, and ETH there is the gas token, not Ethereum.
  // Full chain names in the parenthesis ("Base (Arbitrum)") still conflict.
  if (headChain && found.size > 1) {
    for (const [chain, candidate] of [...found]) {
      if (chain === headChain) continue;
      const core = candidateForms(candidate).at(-1).replace(/[^a-z]/gi, "");
      if (core.length <= 4) found.delete(chain);
    }
  }
  if (found.size === 1) return { status: "ok", chain: [...found.keys()][0] };
  if (found.size > 1) return { status: "conflict", chains: [...found.keys()] };
  return { status: "none" };
}
