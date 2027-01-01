<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The proxy demo's own system config: the URL Nextcloud names in links and
// mail when NEXTCLOUD_URL is set.
$CONFIG = [];
if (getenv('NEXTCLOUD_URL')) {
	$CONFIG['overwrite.cli.url'] = getenv('NEXTCLOUD_URL');
}
