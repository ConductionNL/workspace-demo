<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Stores the OpenProject tokens of tokens.rb (JSON on stdin) for each demo
// user, where the integration keeps them after Connect. The tokens do not
// expire, so the far-future expiry keeps the integration from refreshing.

require '/usr/src/nextcloud/lib/base.php';

$config = \OCP\Server::get(\OCP\IConfig::class);
$tokens = json_decode(stream_get_contents(STDIN), true, flags: JSON_THROW_ON_ERROR);
foreach ($tokens as $userId => $token) {
	$config->setUserValue($userId, 'integration_openproject', 'token', $token['token']);
	$config->setUserValue($userId, 'integration_openproject', 'refresh_token', $token['refresh_token']);
	$config->setUserValue($userId, 'integration_openproject', 'token_expires_at', '4102444800');
	$config->setUserValue($userId, 'integration_openproject', 'user_id', (string)$token['user_id']);
	$config->setUserValue($userId, 'integration_openproject', 'user_name', $token['user_name']);
}
echo 'OpenProject tokens stored for ' . implode(', ', array_keys($tokens)) . ".\n";
