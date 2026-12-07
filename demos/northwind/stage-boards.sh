#!/bin/sh
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Copies the design-system boards the Northwind stage shows into
# demos/northwind/image/stage/ds/, at one design-system commit, with the files
# they load (screens.css, theme.js, design-systems.json, the English catalogues
# and the logos theme.js swaps in). The stage (image/stage/) is served by the
# demo at /stage/. Run it again to move the stage to a newer design-system.
#
#   demos/northwind/stage-boards.sh <design-system checkout>
set -eu

ds=${1:?usage: demos/northwind/stage-boards.sh <design-system checkout>}
cd "$(dirname "$0")"
out=image/stage/ds
boards="TbShell MlInbox MlLinkWorkPackage MlThread MlDeckCardFromMail MlHeader OpWorkPackages OpWorkPackageNextcloud"

rm -rf "$out"
copy() { mkdir -p "$out/$(dirname "$1")"; cp "$ds/$1" "$out/$1"; }
for file in preview/screens/screens.css preview/screens/theme.js preview/screens/design-systems.json \
    preview/screens/i18n/en/_common.json preview/screens/assets/zuiddrecht/emblem.svg; do
    copy "$file"
done
for board in $boards; do
    copy "preview/screens/boards/$board.html"
    [ -f "$ds/preview/screens/i18n/en/$board.json" ] && copy "preview/screens/i18n/en/$board.json"
done
# The logos of the default design system (theme.js swaps them into <img data-sc-logo>).
for logo in $(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(" ".join(sorted(set(d["systems"][d["default"]]["logos"].values()))))' "$ds/preview/screens/design-systems.json"); do
    copy "$(python3 -c 'import os,sys; print(os.path.normpath(os.path.join("preview/screens", sys.argv[1])))' "$logo")"
done
git -C "$ds" rev-parse HEAD > "$out/REF"
echo "Stage boards from design-system $(cat "$out/REF") in demos/northwind/$out"
