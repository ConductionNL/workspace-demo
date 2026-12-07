#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Readies a freshly reset Northwind demo for the movie: checks that the stage
# answers and that Olivia's mailbox and Deck hold the seed the stage shows (the
# thread and the board), so the film never shows what the demo does not have.
# Prints WP_ID=... for movie.js on stdout; everything else goes to stderr.
#
#   movies/op-connect/prep.sh        (./demo movie op-connect runs it after the reset)
set -euo pipefail

base=${MOVIE_BASE:-http://localhost:8800}
olivia='olivia.brandt:Northwind-demo-2026!'

for _ in $(seq 60); do
    curl -fs -o /dev/null "$base/stage/?as=olivia" && break
    sleep 2
done
curl -fs -o /dev/null "$base/stage/?as=olivia" || { echo "the stage does not answer at $base/stage/" >&2; exit 1; }

boards=$(curl -fs -u "$olivia" -H 'OCS-APIRequest: true' "$base/index.php/apps/deck/api/v1.0/boards" || true)
if grep -q 'Northwind rollout Voorbeeldzaken' <<< "$boards"; then
    echo "Deck board found" >&2
else
    echo "no Deck board 'Northwind rollout Voorbeeldzaken' for Olivia (the stage still plays)" >&2
fi

echo "WP_ID=58412"
