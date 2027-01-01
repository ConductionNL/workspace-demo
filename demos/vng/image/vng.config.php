<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The vng demo has no settings of its own beyond the address it is opened on.
$CONFIG = [];
if (getenv('NEXTCLOUD_URL')) {
	$CONFIG['overwrite.cli.url'] = getenv('NEXTCLOUD_URL');
}
