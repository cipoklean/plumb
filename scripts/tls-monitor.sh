#!/usr/bin/env bash
set -euo pipefail

HOST="hermes-node.tail007e79.ts.net"
PORT="8443"
LOG="/home/ubuntu/plumb/evidence/tls-monitor.jsonl"
TS="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

PUB_IP="$(dig +short @1.1.1.1 "$HOST" A | head -n 1 || true)"

probe() {
  local label="$1" url="$2" resolve_arg="$3"
  local body_file; body_file="$(mktemp)"
  local metrics
  if [ -n "$resolve_arg" ]; then
    metrics="$(curl -sS --max-time 10 --resolve "$resolve_arg" -o "$body_file" \
      -w '%{http_code} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total}' \
      "$url" 2>&1 || echo "ERR 0 0 0 0")"
  else
    metrics="$(curl -sS --max-time 10 -o "$body_file" \
      -w '%{http_code} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total}' \
      "$url" 2>&1 || echo "ERR 0 0 0 0")"
  fi
  local ok="false"
  if python3 - "$body_file" <<'EOF' 2>/dev/null
import json, sys
try:
    body = json.load(open(sys.argv[1]))
except Exception:
    sys.exit(1)
# Chain-style answers carry signal_status; EDGAR health is {"version":...,"ok":true}
sys.exit(0 if body.get("signal_status") == "ok" or body.get("ok") is True else 1)
EOF
  then ok="true"; fi
  rm -f "$body_file"
  read -r code conn tls ttfb total _ <<< "$metrics"
  printf '"%s":{"http":"%s","app_ok":%s,"connect_s":%s,"tls_s":%s,"ttfb_s":%s,"total_s":%s}' \
    "$label" "${code:-ERR}" "$ok" "${conn:-0}" "${tls:-0}" "${ttfb:-0}" "${total:-0}"
}

local_health="$(probe local_health "http://127.0.0.1:8710/health" "")"
local_edgar="$(probe local_edgar "http://127.0.0.1:8715/health" "")"
if [ -n "$PUB_IP" ]; then
  ext_health="$(probe ext_health "https://${HOST}:${PORT}/health" "${HOST}:${PORT}:${PUB_IP}")"
  ext_validator="$(probe ext_validator "https://${HOST}:${PORT}/v1/validator-performance?validator_index=1" "${HOST}:${PORT}:${PUB_IP}")"
  ext_edgar="$(probe ext_edgar "https://${HOST}/edgar/health" "${HOST}:443:${PUB_IP}")"
  ext_edgar_filing="$(probe ext_edgar_filing "https://${HOST}/edgar/v1/filings?entity=Apple+Inc.&period=10-Q+in+2025" "${HOST}:443:${PUB_IP}")"
else
  ext_health='"ext_health":{"http":"DNS_ERR","app_ok":false,"connect_s":0,"tls_s":0,"ttfb_s":0,"total_s":0}'
  ext_validator='"ext_validator":{"http":"DNS_ERR","app_ok":false,"connect_s":0,"tls_s":0,"ttfb_s":0,"total_s":0}'
  ext_edgar='"ext_edgar":{"http":"DNS_ERR","app_ok":false,"connect_s":0,"tls_s":0,"ttfb_s":0,"total_s":0}'
  ext_edgar_filing='"ext_edgar_filing":{"http":"DNS_ERR","app_ok":false,"connect_s":0,"tls_s":0,"ttfb_s":0,"total_s":0}'
fi

line="{\"ts\":\"$TS\",\"funnel_ip\":\"${PUB_IP:-none}\",${local_health},${local_edgar},${ext_health},${ext_validator},${ext_edgar},${ext_edgar_filing}}"
echo "$line" >> "$LOG"
echo "$line"
