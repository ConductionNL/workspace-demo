<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Euro-Office, shared by all demos (base/shared): the browser loads the editor
// from OFFICE_URL, Nextcloud and the document server reach each other on the
// workspace-demo-shared network.
$CONFIG = [
	'eurooffice' => [
		'DocumentServerUrl' => getenv('OFFICE_URL') ?: 'http://localhost:8090/',
		'DocumentServerInternalUrl' => getenv('OFFICE_INTERNAL_URL') ?: 'http://euro-office/',
		'StorageUrl' => getenv('OFFICE_STORAGE_URL') ?: 'http://ministry-nextcloud/',
		'jwt_secret' => (string)getenv('OFFICE_JWT_SECRET'),
	],
];
// The address cron and occ write into links, such as Goedkeuren in a
// notification about a step of an approval route: the demo's public address
// (NEXTCLOUD_URL in compose.yaml), else the one the seed set.
if (getenv('NEXTCLOUD_URL')) {
	$CONFIG['overwrite.cli.url'] = getenv('NEXTCLOUD_URL');
}
