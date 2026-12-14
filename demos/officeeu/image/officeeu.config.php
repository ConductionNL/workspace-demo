<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Euro-Office: the browser loads the editor from OFFICE_URL, Nextcloud and
// the document server reach each other by service name. The secret comes
// from the environment only: there is no default.
$CONFIG = [
	'eurooffice' => [
		'DocumentServerUrl' => getenv('OFFICE_URL') ?: 'http://localhost:8821/',
		'DocumentServerInternalUrl' => 'http://office/',
		'StorageUrl' => 'http://nextcloud/',
		'jwt_secret' => getenv('OFFICE_JWT_SECRET') ?: '',
	],
];
if (getenv('NEXTCLOUD_URL')) {
	$CONFIG['overwrite.cli.url'] = getenv('NEXTCLOUD_URL');
}
