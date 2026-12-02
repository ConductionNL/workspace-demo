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
