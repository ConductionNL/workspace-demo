<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Euro-Office: the browser loads the editor from OFFICE_URL, Nextcloud and
// the document server reach each other by service name.
$CONFIG = [
	'eurooffice' => [
		'DocumentServerUrl' => getenv('OFFICE_URL') ?: 'http://localhost:8701/',
		'DocumentServerInternalUrl' => 'http://office/',
		'StorageUrl' => 'http://nextcloud/',
		'jwt_secret' => getenv('OFFICE_JWT_SECRET') ?: 'frankendesk-office-demo-secret-change-me',
	],
];
// The address cron and occ write into links, such as Approve in a
// notification about a step of an approval route: the demo's public address
// (NEXTCLOUD_URL in compose.yaml), else the one the seed set.
if (getenv('NEXTCLOUD_URL')) {
	$CONFIG['overwrite.cli.url'] = getenv('NEXTCLOUD_URL');
}
