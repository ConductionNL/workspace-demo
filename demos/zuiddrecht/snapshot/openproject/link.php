<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Links Nextcloud and OpenProject for the snapshot, the way the integration's
// integration_setup.sh does: a Nextcloud file storage in OpenProject, the
// OpenProject OAuth client in Nextcloud, and Nextcloud's OAuth client back
// in OpenProject. Runs in the Nextcloud container while both apps are up.
//
//   php link.php <nextcloud-url> <openproject-url> <openproject-admin-api-key>

[, $nextcloud, $openproject, $apiKey] = $argv;

function call(string $method, string $url, array $body, string $credentials, int $tries = 1): array {
	$curl = curl_init($url);
	curl_setopt_array($curl, [
		CURLOPT_CUSTOMREQUEST => $method,
		CURLOPT_USERPWD => $credentials,
		CURLOPT_RETURNTRANSFER => true,
		CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/hal+json', 'X-Requested-With: XMLHttpRequest', 'OCS-APIRequest: true'],
		CURLOPT_POSTFIELDS => json_encode($body),
	]);
	$raw = (string)curl_exec($curl);
	$status = curl_getinfo($curl, CURLINFO_HTTP_CODE);
	$answer = json_decode($raw, true);
	if ($status === 422 && $tries > 1) {
		// A freshly installed Nextcloud can answer OpenProject's first check too slowly.
		sleep(10);
		return call($method, $url, $body, $credentials, $tries - 1);
	}
	if ($status >= 300 || !is_array($answer)) {
		fwrite(STDERR, "$method $url answered $status: $raw\n");
		exit(1);
	}
	return $answer;
}

$storage = call('POST', "$openproject/api/v3/storages", [
	'name' => 'Nextcloud Zuiddrecht',
	'applicationPassword' => '',
	'_links' => [
		'origin' => ['href' => $nextcloud],
		'type' => ['href' => 'urn:openproject-org:api:v3:storages:Nextcloud'],
	],
], "apikey:$apiKey", 3);

$setup = call('POST', "$nextcloud/index.php/apps/integration_openproject/setup", ['values' => [
	'openproject_instance_url' => $openproject,
	'openproject_client_id' => $storage['_embedded']['oauthApplication']['clientId'],
	'openproject_client_secret' => $storage['_embedded']['oauthApplication']['clientSecret'],
	'default_enable_navigation' => true,
	'default_enable_unified_search' => true,
	'setup_project_folder' => false,
	'setup_app_password' => false,
]], 'admin:admin');

call('POST', "$openproject/api/v3/storages/{$storage['id']}/oauth_client_credentials", [
	'clientId' => $setup['nextcloud_client_id'],
	'clientSecret' => $setup['nextcloud_client_secret'],
], "apikey:$apiKey");

echo "Linked: storage {$storage['id']} in OpenProject, OAuth clients on both sides.\n";
