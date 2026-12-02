# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Sourced by base/snapshot.sh. After the seed, demo.sql hands the digital
# policy unit its cases.

PASSWORD='Frankendesk-demo-2026!'

after_seed() {
    psql_nc < demos/frankendesk/snapshot/demo.sql
}
