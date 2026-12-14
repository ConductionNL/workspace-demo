<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Euro-Office, shared by all demos (base/shared): the browser loads the editor
// from OFFICE_URL, Nextcloud and the document server reach each other on the
// workspace-demo-shared network. The secret comes
// from the environment only: there is no default.
$CONFIG = [
	'eurooffice' => [
		'DocumentServerUrl' => getenv('OFFICE_URL') ?: 'http://localhost:8090/',
		'DocumentServerInternalUrl' => getenv('OFFICE_INTERNAL_URL') ?: 'http://euro-office/',
		'StorageUrl' => getenv('OFFICE_STORAGE_URL') ?: 'http://officeeu-nextcloud/',
		'jwt_secret' => getenv('OFFICE_JWT_SECRET') ?: '',
	],
];
if (getenv('NEXTCLOUD_URL')) {
	$CONFIG['overwrite.cli.url'] = getenv('NEXTCLOUD_URL');
}
