#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# The Baarn movie runs on the Zuiddrecht demo: the same preparation.
#
#   movies/baarn/prep.sh   (./demo movie baarn runs it after the reset)
set -euo pipefail

exec "$(cd "$(dirname "$0")" && pwd)/../zuiddrecht/prep.sh"
