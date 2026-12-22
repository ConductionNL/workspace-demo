<?php

/**
 * A stand-in instance for test-intern.sh: the parts of OpenRegister's objects
 * API, the OCS users API and portaliq's provision-user that intern-client.php
 * calls, kept in a JSON file named by INTERN_FAKE_STATE.
 *
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

declare(strict_types=1);

$file  = (string)getenv('INTERN_FAKE_STATE');
$state = json_decode((string)file_get_contents($file), true);
$path  = (string)parse_url((string)$_SERVER['REQUEST_URI'], PHP_URL_PATH);
$verb  = (string)$_SERVER['REQUEST_METHOD'];
$body  = json_decode((string)file_get_contents('php://input'), true) ?? [];
$state['log'][] = "$verb $path";

$answer = static function (int $status, mixed $data) use (&$state, $file): never {
    file_put_contents($file, json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
};

if (preg_match('#^/ocs/v2.php/cloud/users/([^/]+)$#', $path, $m) === 1) {
    $user = $state['users'][rawurldecode($m[1])] ?? null;
    $answer($user === null ? 404 : 200, ['ocs' => ['data' => $user]]);
}

if ($path === '/index.php/apps/portaliq/api/accounts/provision-user' && $verb === 'POST') {
    $id = 'acc-'.$body['uid'];
    $state['objects']['portaliq/portalAccount'][$id] = [
        'subjectRef' => $body['uid'], 'audience' => $body['audience'], 'organisation' => 'org-1',
        'email' => $body['email'], 'verifiedEmail' => $body['verifiedEmail'], 'status' => 'active',
        '@self' => ['id' => $id],
    ];
    $answer(201, ['subjectRef' => $body['uid'], 'status' => 'active', 'isNew' => true]);
}

if (preg_match('#^/index.php/apps/openregister/api/objects/([^/]+)/([^/]+)(?:/([^/]+))?$#', $path, $m) === 1) {
    $key  = $m[1].'/'.$m[2];
    $id   = $m[3] ?? '';
    if (isset($state['objects'][$key]) === false) {
        $answer(404, ['message' => 'no such schema']);
    }

    $rows = &$state['objects'][$key];
    if ($id === '' && $verb === 'GET') {
        $filters = $_GET;
        unset($filters['_limit']);
        $found = array_values(array_filter($rows, static function (array $row) use ($filters): bool {
            foreach ($filters as $field => $value) {
                if ((string)($row[$field] ?? '') !== (string)$value) {
                    return false;
                }
            }

            return true;
        }));
        $answer(200, ['results' => $found]);
    }

    if ($id === '' && $verb === 'POST') {
        $new = (string)$body['id'];
        unset($body['id']);
        $rows[$new] = $body + ['@self' => ['id' => $new]];
        $answer(201, $rows[$new]);
    }

    if (isset($rows[$id]) === false) {
        $answer(404, ['message' => 'not found']);
    }

    if ($verb === 'GET') {
        $answer(200, $rows[$id]);
    }

    if ($verb === 'PATCH') {
        $rows[$id] = array_replace($rows[$id], $body);
        $answer(200, $rows[$id]);
    }
}

$answer(405, ['message' => "$verb $path is not part of the stand-in"]);
