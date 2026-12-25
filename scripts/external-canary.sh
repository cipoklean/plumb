#!/usr/bin/env bash
# external-canary.sh — off-host black-box canary for the plumbline miners.
#
# Exercises every declared capability of BOTH services exactly as an external
# client would: plain DNS resolution, curl, jq. No internal state. Designed to
# run from a separate host on a cron schedule (see plumb/README.md).
#
# Required env:
#   PLUMB_URL        base URL of plumbline-chain
#   EDGAR_URL        base URL of plumbline-edgar
# Optional env:
#   HEALTHCHECK_URL  dead man's switch ping URL: pinged bare on full success,
#                    pinged at /fail on the FIRST failure. When set, a failed
#                    ping transport is itself a canary failure.
#   CURL_TIMEOUT     per-request timeout seconds (default 30)
#
# Exit 0 when every probe behaves to contract, 1 otherwise. Query strings and
# response bodies are never echoed; secrets never logged.

set -u
CURL_TIMEOUT="${CURL_TIMEOUT:-30}"
FAILURES=0
CHECKS=0
PING_FAILED=0

need() { command -v "$1" >/dev/null 2>&1 || { echo "canary: missing dependency: $1" >&2; exit 2; }; }
need curl
need jq

if [ -z "${PLUMB_URL:-}" ] || [ -z "${EDGAR_URL:-}" ]; then
  echo "canary: PLUMB_URL and EDGAR_URL must be set" >&2
  exit 2
fi
PLUMB_URL="${PLUMB_URL%/}"
EDGAR_URL="${EDGAR_URL%/}"

# ping <suffix> — heartbeat transport failure is a failure when configured.
ping() {
  [ -z "${HEALTHCHECK_URL:-}" ] && return 0
  curl -fsS -o /dev/null --max-time 10 "${HEALTHCHECK_URL}${1}" 2>/dev/null || { PING_FAILED=1; return 1; }
}

pass() { CHECKS=$((CHECKS+1)); echo "ok   - $1"; }
fail() {
  CHECKS=$((CHECKS+1)); FAILURES=$((FAILURES+1))
  echo "FAIL - $1"
  # Alert on the FIRST failure immediately — never wait for the sweep to end.
  if [ "$FAILURES" -eq 1 ]; then ping "/fail" || echo "canary: heartbeat /fail ping transport failed"; fi
}

# expect_ok <label> <url> <jq predicate applied to the single top-level object>
expect_ok() {
  local response rc body
  response=$(curl -sS --max-time "$CURL_TIMEOUT" -w $'\n%{http_code}' "$2" 2>/dev/null) || { fail "$1 (transport)"; return; }
  rc=${response##*$'\n'}; body=${response%$'\n'*}
  if [[ $rc == 200 ]] && jq -es "length==1 and (.[0] | ($3))" <<<"$body" >/dev/null 2>&1; then pass "$1"; else fail "$1 (HTTP $rc or body mismatch)"; fi
}
expect_err() { expect_ok "$1" "$2" '.signal_status=="error" and (.error|type=="string")'; }

# Fresh evidence: as_of within the last 15 minutes of wall clock.
FRESH='(.as_of != null) and ((now - ((.as_of[:19] + "Z") | fromdateiso8601)) | . >= -5 and . < 900)'

echo "canary: probing plumbline-chain and plumbline-edgar at $(date -u +%FT%TZ)"

# --- plumbline-chain ---------------------------------------------------------
expect_ok "chain /health" \
  "$PLUMB_URL/health" \
  '.ok==true and .service=="plumbline"'

expect_ok "gas price (ethereum, positive exact wei)" \
  "$PLUMB_URL/v1/gas-price?chain=ethereum" \
  ".signal_status==\"ok\" and (.gas_price_gwei|type==\"number\") and .gas_price_gwei>0 and .gas_price_gwei<=100000 and (.gas_price_wei|type==\"string\") and ((.gas_price_wei|tonumber)>0) and $FRESH"

expect_ok "validator performance (index 1)" \
  "$PLUMB_URL/v1/validator-performance?validator_index=1" \
  ".signal_status==\"ok\" and .validator_index==1 and (.effective_balance|type==\"number\") and .effective_balance>=0 and .effective_balance<=2100000000000 and $FRESH"

expect_ok "token supply (USDC ethereum, exact contract, pinned)" \
  "$PLUMB_URL/v1/token-supply?token=USDC&chain=ethereum" \
  ".signal_status==\"ok\" and (.token|ascii_downcase)==\"0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48\" and .token_symbol==\"USDC\" and (.total_supply|type==\"number\") and .total_supply>0 and .total_supply<=1e15 and .block_pinned==true and $FRESH"

expect_ok "wallet balance (vitalik.eth ethereum, pinned, bounded)" \
  "$PLUMB_URL/v1/wallet-balance?address=vitalik.eth&chain=ethereum" \
  ".signal_status==\"ok\" and .chain==\"ethereum\" and (.balance|type==\"number\") and .balance>=0 and .balance<=1e15 and .block_pinned==true and .token_symbol==\"ETH\" and $FRESH"

expect_ok "tvl (aave ethereum, verified, chain matches)" \
  "$PLUMB_URL/v1/tvl?protocol=aave&chain=ethereum" \
  ".signal_status==\"ok\" and (.tvl_usd|type==\"number\") and .tvl_usd>0 and .tvl_usd<=1e13 and .tvl_usd==.chain_tvl_usd and (.chain|ascii_downcase)==\"ethereum\" and .verdict==\"verified\" and $FRESH"

expect_ok "bitcoin honest decline (not_served, null gwei)" \
  "$PLUMB_URL/v1/gas-price?chain=bitcoin" \
  '.signal_status=="ok" and .status=="not_served" and .gas_price_gwei==null and (.answer|test("sat/vB"))'

expect_ok "gas price (base, agreeing chain and network aliases)" \
  "$PLUMB_URL/v1/gas-price?chain=base&network=base" \
  ".signal_status==\"ok\" and (.chain|ascii_downcase)==\"base\" and (.gas_price_gwei|type==\"number\") and .gas_price_gwei>0 and $FRESH"

# --- plumbline-edgar ---------------------------------------------------------
expect_ok "edgar /health" \
  "$EDGAR_URL/health" \
  '.ok==true and .service=="plumb-edgar"'

# Apple 10-Q in 2015: exact newest-first accession list (archive regression).
expect_ok "edgar Apple 10-Q in 2015 archive (exact accessions)" \
  "$EDGAR_URL/v1/filings?entity=AAPL&period=10-Q%20in%202015" \
  '.signal_status=="ok" and .filing_count==3 and ([.filing_details[].accession_number]==["0001193125-15-259935","0001193125-15-153166","0001193125-15-023697"])'

# 2025 Form 10-K: exactly one filing, dated 2025-10-31.
expect_ok "edgar Apple 2025 Form 10-K (exactly one, dated)" \
  "$EDGAR_URL/v1/filings?entity=Apple&period=2025%20Form%2010-K" \
  '.signal_status=="ok" and .filing_count==1 and .filing_details[0].filing_date=="2025-10-31"'

# Punctuated form with terminal punctuation parses identically.
expect_ok "edgar punctuated 2025 Form 10-K." \
  "$EDGAR_URL/v1/filings?entity=Apple&period=2025%20Form%2010-K." \
  '.signal_status=="ok" and .filing_count==1'

# Unrecognized period text is ANSWERED with the disclosed 12-month default.
expect_ok "edgar nonsense period -> disclosed default_last_12_months" \
  "$EDGAR_URL/v1/filings?entity=Apple&period=flibbertigibbet" \
  '.signal_status=="ok" and .period_basis=="default_last_12_months"'

# A missing entity is still a handled error refusal, not a crash.
expect_err "edgar error refusal (missing entity)" \
  "$EDGAR_URL/v1/filings?entity=&period=2025"

# --- verdict -----------------------------------------------------------------
if [ "$FAILURES" -eq 0 ] && [ "$PING_FAILED" -eq 0 ]; then
  echo "canary: PASS ($CHECKS checks)"
  ping "" || { echo "canary: success-ping transport failed"; exit 1; }
  exit 0
fi
if [ "$PING_FAILED" -eq 1 ]; then
  echo "canary: FAIL ($FAILURES of $CHECKS checks failed; heartbeat transport failed)"
else
  echo "canary: FAIL ($FAILURES of $CHECKS checks failed)"
fi
exit 1
