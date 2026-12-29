<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// First start of a container: points richdocuments at Collabora, points
// Nextcloud and OpenProject at each other's address when it differs from the
// snapshot's, moves the work package dates to today, and gives the OpenProject accounts the passwords from the
// environment. Every step compares with the database, so running it twice
// changes nothing the second time.

require '/usr/src/nextcloud/lib/base.php';

$nextcloudUrl = rtrim((string)getenv('NEXTCLOUD_URL'), '/');
$openprojectUrl = rtrim((string)getenv('OPENPROJECT_URL'), '/');
$config = \OCP\Server::get(\OCP\IConfig::class);
$nc = \OCP\Server::get(\OCP\IDBConnection::class);

// Collabora: the browser loads the editor from COLLABORA_URL, Nextcloud asks
// COLLABORA_INTERNAL_URL for its discovery, and Collabora calls Nextcloud back
// on COLLABORA_CALLBACK_URL. Only this demo's Nextcloud may call it (WOPI allowlist).
$collabora = [
	'wopi_url' => rtrim((string)getenv('COLLABORA_INTERNAL_URL'), '/'),
	'public_wopi_url' => rtrim((string)getenv('COLLABORA_URL'), '/'),
	'wopi_callback_url' => rtrim((string)getenv('COLLABORA_CALLBACK_URL'), '/'),
];
if ($collabora['wopi_url'] !== '') {
	foreach ($collabora as $key => $value) {
		if ($value !== '' && $config->getAppValue('richdocuments', $key) !== $value) {
			$config->setAppValue('richdocuments', $key, $value);
		}
	}
	echo "Collabora is at {$collabora['public_wopi_url']}.\n";
}

$op = new PDO(
	'pgsql:host=' . $config->getSystemValueString('dbhost', 'db') . ';dbname=openproject',
	'openproject',
	'zuiddrecht',
	[PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);

$bakedOpenproject = rtrim($config->getAppValue('integration_openproject', 'openproject_instance_url'), '/');
if ($openprojectUrl !== '' && $bakedOpenproject !== '' && $openprojectUrl !== $bakedOpenproject) {
	$config->setAppValue('integration_openproject', 'openproject_instance_url', $openprojectUrl);
	$nc->executeStatement(
		'UPDATE *PREFIX*oauth2_clients SET redirect_uri = REPLACE(redirect_uri, ?, ?) WHERE redirect_uri LIKE ?',
		[$bakedOpenproject, $openprojectUrl, $bakedOpenproject . '%']
	);
	echo "OpenProject is at $openprojectUrl.\n";
}

$bakedNextcloud = rtrim((string)$op->query("SELECT host FROM storages WHERE provider_type = 'Storages::NextcloudStorage' LIMIT 1")->fetchColumn(), '/');
if ($nextcloudUrl !== '' && $bakedNextcloud !== '' && $nextcloudUrl !== $bakedNextcloud) {
	$op->prepare("UPDATE storages SET host = ? WHERE provider_type = 'Storages::NextcloudStorage'")->execute([$nextcloudUrl . '/']);
	$op->prepare('UPDATE oauth_applications SET redirect_uri = REPLACE(redirect_uri, ?, ?)')->execute([$bakedNextcloud, $nextcloudUrl]);
	echo "Nextcloud is at $nextcloudUrl for OpenProject.\n";
}

$days = (int)$op->query('SELECT current_date - baked FROM zuiddrecht_demo')->fetchColumn();
if ($days > 0) {
	$op->beginTransaction();
	$op->prepare('UPDATE work_packages SET start_date = start_date + ?, due_date = due_date + ?')->execute([$days, $days]);
	$op->exec('UPDATE zuiddrecht_demo SET baked = current_date');
	$op->commit();
	echo "Work package dates moved $days days.\n";
}

// OpenProject reads bcrypt hashes; $2a$ and $2y$ are the same algorithm.
$setPassword = $op->prepare(
	"UPDATE user_passwords SET hashed_password = ?, salt = NULL, type = 'UserPassword::Bcrypt'
	 WHERE user_id IN (SELECT id FROM users WHERE login = ?)"
);
$passwords = [];
if ((string)getenv('DEMO_PASSWORD') !== '') {
	foreach ($op->query("SELECT login FROM users WHERE type = 'User' AND login <> 'admin' AND login <> ''")->fetchAll(PDO::FETCH_COLUMN) as $login) {
		$passwords[$login] = (string)getenv('DEMO_PASSWORD');
	}
}
if ((string)getenv('ADMIN_PASSWORD') !== '' && getenv('ADMIN_PASSWORD') !== 'admin') {
	$passwords['admin'] = (string)getenv('ADMIN_PASSWORD');
}
foreach ($passwords as $login => $password) {
	$setPassword->execute(['$2a$' . substr(password_hash($password, PASSWORD_BCRYPT), 4), $login]);
}
if ($passwords !== []) {
	echo 'OpenProject passwords set for ' . implode(', ', array_keys($passwords)) . ".\n";
}
