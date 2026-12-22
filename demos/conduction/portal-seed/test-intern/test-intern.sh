#!/usr/bin/env bash
# Runs intern-client.php against a stand-in instance (router.php) and checks
# the dry run writes nothing, --apply writes once, a second --apply changes
# nothing, --verify passes, and another client's rows are never written.
#
#   bash demos/conduction/portal-seed/test-intern/test-intern.sh
#
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
set -u
here="$(cd "$(dirname "$0")" && pwd)"
script="$here/../intern-client.php"
work="$(mktemp -d)"
port="${INTERN_TEST_PORT:-8731}"
failures=0

check() { # name, command...
    local name="$1"; shift
    if "$@"; then echo "ok   $name"; else echo "FAIL $name"; failures=$((failures + 1)); fi
}

# Zuiddrecht is held by another client, with two availability days and a check.
fresh_state() {
    cat > "$work/state.json" <<'JSON'
{
  "users": {
    "ruben": {"email": "ruben@conduction.nl", "displayname": "Ruben"},
    "robert": {"email": "robert@conduction.nl", "displayname": "Robert"},
    "remco": {"email": "remco@conduction.nl", "displayname": "Remco"},
    "remko": {"email": "remko@conduction.nl", "displayname": "Remko"},
    "thijn": {"email": "thijn@conduction.nl", "displayname": "Thijn"},
    "marleen": {"email": "marleen@conduction.nl", "displayname": "Marleen"}
  },
  "objects": {
    "pipelinq/client": {"other": {"name": "Gemeente Zuiddrecht", "@self": {"id": "other"}}},
    "pipelinq/contact": {},
    "portaliq/portalAccount": {},
    "stackiq/clientEnvironment": {"env-zd": {"name": "Gemeente Zuiddrecht", "host": "zuiddrecht.conduction.cloud", "sourceRef": "zuiddrecht", "client": "other", "status": "active", "apps": [{"appId": "dossiq", "installedVersion": "2.4.1"}], "@self": {"id": "env-zd"}}},
    "stackiq/environmentCheck": {"c1": {"environment": "env-zd", "client": "other", "service": "workplace", "state": "ok", "@self": {"id": "c1"}}},
    "stackiq/availabilityDay": {"d1": {"environment": "env-zd", "client": "other", "date": "2026-12-20", "uptimePercent": 100, "@self": {"id": "d1"}}, "d2": {"environment": "env-zd", "client": "other", "date": "2026-12-21", "uptimePercent": 99.5, "@self": {"id": "d2"}}},
    "stackiq/backupRun": {}
  },
  "log": []
}
JSON
}

fresh_state
INTERN_FAKE_STATE="$work/state.json" php -S "127.0.0.1:$port" "$here/router.php" > "$work/server.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null; rm -rf "$work"' EXIT
sleep 1

run() { PORTAL_SEED_PASSWORD=test php "$script" --base "http://127.0.0.1:$port" --user admin "$@" > "$work/out.txt" 2>&1; }
writes() { grep -cE '"(POST|PATCH|PUT|DELETE) ' "$work/state.json"; }
other_rows() { python3 -c "import json,sys; s=json.load(open('$work/state.json')); o=s['objects']; print(json.dumps([o['pipelinq/client']['other'], o['stackiq/clientEnvironment']['env-zd'], o['stackiq/availabilityDay']['d1'], o['stackiq/environmentCheck']['c1']], sort_keys=True))"; }
before="$(other_rows)"

run
check 'dry run exits 0' grep -q 'Done.' "$work/out.txt"
check 'dry run writes nothing' test "$(writes)" = 0
check 'dry run would create the client' grep -q 'would create client Conduction intern' "$work/out.txt"
check 'dry run would provision six accounts' test "$(grep -c 'would provision account' "$work/out.txt")" = 6

run --verify
check 'verify fails before apply' grep -q 'FAIL one client' "$work/out.txt"

run --apply
cp "$work/out.txt" "$work/apply.txt"
check 'apply exits clean' grep -q 'Done.' "$work/apply.txt"
check 'apply creates six contacts' test "$(grep -c '^created contact' "$work/apply.txt")" = 6
check 'apply provisions six accounts' test "$(grep -c '^provisioned account' "$work/apply.txt")" = 6
check 'apply mirrors the environment' grep -q '^created environment mirror' "$work/apply.txt"
check 'apply mirrors two availability days' grep -q 'availabilityDay of the mirror: 2 created' "$work/apply.txt"
check 'another client is not written' test "$(other_rows)" = "$before"

count="$(writes)"
run --apply
check 'second apply changes nothing' test "$(writes)" = "$count"
check 'second apply finds everything' test "$(grep -c '^found' "$work/out.txt")" -ge 14

run --verify
check 'verify passes' test "$(grep -c '^OK' "$work/out.txt")" = 11
check 'verify has no failure' test "$(grep -c '^FAIL' "$work/out.txt")" = 0

# A contact of another client holding Robert's address: reported, not linked.
python3 - "$work/state.json" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
s['objects']['pipelinq/contact']['stray'] = {'email': 'robert@conduction.nl', 'client': 'other', '@self': {'id': 'stray'}}
json.dump(s, open(sys.argv[1], 'w'))
PY
run
check 'a contact of another client is a conflict' grep -q '^CONFLICT contact robert' "$work/out.txt"
run --verify
check 'verify reports robert' grep -q '^FAIL robert' "$work/out.txt"

[ "$failures" = 0 ] && echo 'All checks passed.' || echo "$failures check(s) failed."
exit $(( failures > 0 ))
