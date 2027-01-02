#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Proves base/register-import-check.sh: it passes with one summary line when
# OpenRegister lists no problem, and stops with the app, its missing schemas and
# the logged refusal when it lists one. `setpriv` is replaced by a stub that
# answers for `php occ`, so no Nextcloud is needed.
#
#   sh base/test-register-import-check.sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/bin" "$work/nc/data" "$work/nc/custom_apps/openregister"

cat > "$work/bin/setpriv" <<'STUB'
#!/bin/sh
# setpriv --reuid=... --regid=... --init-groups php occ <command...>
cat "$FIXTURE"
exit "${FIXTURE_EXIT:-0}"
STUB
chmod +x "$work/bin/setpriv"

run() {
    PATH="$work/bin:$PATH" NEXTCLOUD_DIR="$work/nc" FIXTURE="$1" FIXTURE_EXIT="${2:-0}" \
        sh "$here/register-import-check.sh"
}

fail() { echo "FAIL: $*" >&2; exit 1; }

# 1. Every register current: one summary line, exit 0.
printf '\n3 declared · 3 current · 0 behind · 0 ABSENT\n' > "$work/current.txt"
out=$(run "$work/current.txt" 2>&1) || fail "a clean inventory stopped the build"
[ "$out" = "3 declared · 3 current · 0 behind · 0 ABSENT" ] || fail "expected only the summary line, got: $out"

# 2. A register missing two schemas: exit 1, naming app, slugs and the logged refusal.
cat > "$work/absent.txt" <<'FIX'
  pipelinq               pipelinq                 ABSENT    shipped v1.0.0 · missing schemas: lead, ticket

3 declared · 2 current · 0 behind · 1 ABSENT
FIX
printf '%s\n' '{"app":"openregister","message":"Skipping object lead for pipelinq: unknown authorization action noteAs"}' \
    > "$work/nc/data/nextcloud.log"
if out=$(run "$work/absent.txt" 2>&1); then fail "a missing schema did not stop the build"; fi
case $out in *"missing schemas: lead, ticket"*) ;; *) fail "the missing schemas are not named: $out" ;; esac
case $out in *"noteAs"*) ;; *) fail "the logged refusal is not shown: $out" ;; esac

# 3. The command itself failing stops the build too.
printf 'Command "openregister:descriptors:list" is not defined.\n' > "$work/broken.txt"
if out=$(run "$work/broken.txt" 1 2>&1); then fail "a failing command passed"; fi
case $out in *"could not run"*) ;; *) fail "the failure is not explained: $out" ;; esac

# 4. A demo without OpenRegister has nothing to check, and must not stop.
mkdir -p "$work/bare"
out=$(PATH="$work/bin:$PATH" NEXTCLOUD_DIR="$work/bare" FIXTURE="$work/broken.txt" FIXTURE_EXIT=1 sh "$here/register-import-check.sh" 2>&1) \
    || fail "a demo without OpenRegister stopped the build"
case $out in *"no register to check"*) ;; *) fail "the skip is not stated: $out" ;; esac

# 5. A summary that counts a behind or ABSENT register stops the build, even when the row above it is not in the known format.
printf 'pipelinq: shipped v1.0.0, missing schemas lead, ticket\n\n3 declared · 2 current · 0 behind · 1 ABSENT\n' > "$work/unknown-format.txt"
if out=$(run "$work/unknown-format.txt" 2>&1); then fail "a summary with an ABSENT register passed"; fi
case $out in *"1 ABSENT"*) ;; *) fail "the summary is not shown: $out" ;; esac

echo "register-import-check: 5 cases passed"
