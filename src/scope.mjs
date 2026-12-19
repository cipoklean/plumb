// scope.mjs — shared chain-scope extraction helpers for server.mjs, wallet.mjs
// and token.mjs (H-03). One parser contract everywhere: capture COMPLETE
// address-like tokens and validate them before extraction, collect EVERY
// explicit scope mention (on/in phrases, colon prefixes, parentheses, chain
// aliases inside the query), remove scope spans before symbol matching, and
// refuse any ambiguity instead of silently picking a winner.

/**
 * Reduce every collected scope mention to one canonical chain, or throw
 * http 400 when two distinct chains are named. Empty input -> null.
 */
export function oneScope(values, normalize) {
  const scopes = [...new Set(values.filter(Boolean).map(normalize))];
  if (scopes.length > 1) {
    throw Object.assign(
      new Error(`ambiguous conflicting chains in query: ${scopes.join(" vs ")} — name exactly one chain`),
      { http: 400 }
    );
  }
  return scopes[0] ?? null;
}

// A full 0x-prefixed hex token that is NOT exactly 40 hex chars is a malformed
// address — it must be rejected up front, never silently truncated to 40 chars
// or ignored down to a shorter fragment.
export function findMalformedAddressTokens(text) {
  const bad = [];
  // Capture 0x plus ANY word-char run — a 40-hex address carrying a non-hex
  // suffix (or hex overshoot) is one malformed token, never a valid prefix.
  for (const m of String(text || "").matchAll(/0x[\w]*/gi)) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(m[0])) bad.push(m[0]);
  }
  return bad;
}

export function assertNoMalformedAddresses(text) {
  const bad = findMalformedAddressTokens(text);
  if (bad.length) {
    throw Object.assign(
      new Error(`malformed address-like token '${bad[0]}' (${bad[0].length - 2} hex chars; an EVM address is exactly 40)`),
      { http: 400 }
    );
  }
}

/**
 * Honest decline (0.3.5): a well-formed question this deployment cannot
 * express or serve — non-EVM gas, unknown token/protocol/chain, cross-chain
 * aggregate asks. HTTP 200 with signal_status "ok" but status/verdict
 * "not_served", confidence 0 and every scored numeric field explicitly null.
 * Never a fabricated or substituted number.
 */
export function decline(fields) {
  return { status: "not_served", verdict: "not_served", confidence: 0, ...fields };
}
