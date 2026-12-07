#!/usr/bin/env bash
# Deploy the nightwave-live Worker to Cloudflare from the command line.
# Needs CLOUDFLARE_API_TOKEN with "Workers Scripts: Edit" + "Workers KV Storage: Edit".
set -euo pipefail
ACCT=3b7e5b8130d4398e54d7eb111347e100
SCRIPT=nightwave-live
API=https://api.cloudflare.com/client/v4
TOK=${CLOUDFLARE_API_TOKEN:?set CLOUDFLARE_API_TOKEN}
SRC=$(cd "$(dirname "$0")" && pwd)/worker.js

hdr=(-H "Authorization: Bearer $TOK")

echo "== verify token"
curl -s "${hdr[@]}" "$API/user/tokens/verify" | python3 -c "import sys,json;d=json.load(sys.stdin);print('token ok' if d.get('success') else d)"

echo "== find KV namespace 'nightwave'"
NS=$(curl -s "${hdr[@]}" "$API/accounts/$ACCT/storage/kv/namespaces?per_page=100" \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print(next((n['id'] for n in d['result'] if n['title']=='nightwave'),''))")
[ -n "$NS" ] || { echo "namespace not found"; exit 1; }
echo "namespace $NS"

echo "== upload worker + KV binding"
META=$(python3 - "$NS" <<'PY'
import json,sys
ns=sys.argv[1]
print(json.dumps({
  "main_module":"worker.js",
  "compatibility_date":"2025-01-01",
  "bindings":[{"type":"kv_namespace","name":"NW","namespace_id":ns}],
  "observability":{"enabled":True}
}))
PY
)
curl -s -X PUT "${hdr[@]}" \
  -F "metadata=$META;type=application/json" \
  -F "worker.js=@$SRC;type=application/javascript+module" \
  "$API/accounts/$ACCT/workers/scripts/$SCRIPT" \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print('uploaded' if d.get('success') else d)"

echo "== cron every 5 minutes"
curl -s -X PUT "${hdr[@]}" -H 'Content-Type: application/json' \
  -d '{"crons":["*/5 * * * *"]}' \
  "$API/accounts/$ACCT/workers/scripts/$SCRIPT/schedules" \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print('cron set' if d.get('success') else d)"

echo "== kick one run and read the state"
curl -s "https://$SCRIPT.ayman-edu-club.workers.dev/refresh" | head -c 300; echo
sleep 5
curl -s "https://$SCRIPT.ayman-edu-club.workers.dev/health" | head -c 600; echo
