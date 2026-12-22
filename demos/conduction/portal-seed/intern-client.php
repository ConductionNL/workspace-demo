<?php

/**
 * Sets up the client "Conduction intern" on an instance, over HTTP only, so
 * Conduction's own people test Mijn Conduction and book internal projects:
 *
 * - the pipelinq client Conduction intern, with Remco as its account owner and
 *   as the support contact its portal shows;
 * - one pipelinq contact per person, carrying the address of their existing
 *   Nextcloud account, so portaliq links that account to the client;
 * - a portal account on the portal for each existing Nextcloud user, signing in
 *   with their own login (portaliq's provision-user API);
 * - the Zuiddrecht environment for the client, so Overzicht shows its apps,
 *   versions and uptime.
 *
 *   PORTAL_SEED_PASSWORD=<admin app password> php demos/conduction/portal-seed/intern-client.php \
 *       --base https://cloud.example.nl --user admin [--apply | --verify]
 *       [--portal mijn-conduction] [--people ruben,robert,remco,remko,thijn,marleen]
 *       [--support remco] [--environment zuiddrecht]
 *
 * Without --apply it is a dry run: it reads and prints what it would create or
 * change. --verify reads back and checks the result, signing nobody in. The
 * script finds every object by a stable key first, creates under a fixed uuid
 * only what is missing, never deletes, never sends mail and never writes an
 * object of another client: an environment another client holds is mirrored
 * for Conduction intern, not taken over.
 *
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

declare(strict_types=1);

require_once __DIR__.'/seed.php';

const INTERN_NAME   = 'Conduction intern';
const INTERN_PEOPLE = ['ruben', 'robert', 'remco', 'remko', 'thijn', 'marleen'];
const INTERN_OR     = '/index.php/apps/openregister/api/objects/';

/**
 * The options of the command line, or a usage error.
 *
 * @param array<int, string> $argv The arguments.
 *
 * @return array<string, mixed>
 */
function internOptions(array $argv): array
{
    $options = [
        'portal' => 'mijn-conduction',
        'people' => implode(',', INTERN_PEOPLE),
        'support' => 'remco',
        'environment' => 'zuiddrecht',
        'apply' => false,
        'verify' => false,
    ];
    $flags   = ['apply', 'verify', 'dry-run'];
    $values  = ['base', 'user', 'portal', 'people', 'support', 'environment'];
    for ($i = 1; $i < count($argv); $i++) {
        $name  = ltrim($argv[$i], '-');
        $value = null;
        if (str_contains($name, '=') === true) {
            [$name, $value] = explode('=', $name, 2);
        }

        if (in_array($name, $flags, true) === true) {
            $options[$name] = true;
            continue;
        }

        if (in_array($name, $values, true) === false) {
            seedFail("Unknown option --$name.");
        }

        $options[$name] = $value ?? ($argv[++$i] ?? seedFail("Option --$name needs a value."));
    }

    foreach (['base', 'user'] as $required) {
        if (($options[$required] ?? '') === '') {
            seedFail("Option --$required is required.");
        }
    }

    if ($options['apply'] === true && $options['verify'] === true) {
        seedFail('Give --apply or --verify, not both.');
    }

    $options['people']   = array_values(array_unique(array_filter(array_map('trim', explode(',', (string)$options['people'])))));
    $options['base']     = rtrim((string)$options['base'], '/');
    $options['dry-run']  = $options['apply'] === false;
    $options['password'] = (string)getenv('PORTAL_SEED_PASSWORD');
    if ($options['password'] === '') {
        seedFail('Set PORTAL_SEED_PASSWORD to an app password of --user (an administrator).');
    }

    if (in_array($options['support'], $options['people'], true) === false) {
        seedFail("The support contact {$options['support']} is not one of --people.");
    }

    return $options;
}

/**
 * The rows of one schema whose fields equal the given values.
 *
 * @param array<string, string> $filters Field to value.
 *
 * @return array<int, array<string, mixed>>
 */
function internFind(array $options, string $register, string $schema, array $filters): array
{
    [$status, $answer] = seedHttp($options, 'GET', INTERN_OR.$register.'/'.$schema.'?'.http_build_query($filters + ['_limit' => 50]));
    if ($status === 404) {
        seedFail("The instance has no $register/$schema: install and enable its app first.");
    }

    if ($status >= 300) {
        seedFail("GET $register/$schema answered $status ".seedShort($answer));
    }

    $rows = array_values(array_filter((array)($answer['results'] ?? []), 'is_array'));

    // The filter is a hint; check every field ourselves.
    return array_values(array_filter($rows, static function (array $row) use ($filters): bool {
        foreach ($filters as $field => $value) {
            if (strcasecmp(trim((string)internValue($row[$field] ?? '')), trim($value)) !== 0) {
                return false;
            }
        }

        return true;
    }));
}

/**
 * The id of a row, or of a reference to one.
 */
function internValue(mixed $value): string
{
    if (is_array($value) === true) {
        return (string)($value['id'] ?? $value['uuid'] ?? $value['@self']['id'] ?? '');
    }

    return is_scalar($value) === true ? (string)$value : '';
}

/**
 * The id of a row.
 */
function internId(array $row): string
{
    return (string)($row['@self']['id'] ?? $row['id'] ?? $row['uuid'] ?? '');
}

/**
 * The fields of $wanted that the row does not hold yet.
 *
 * @return array<string, mixed>
 */
function internChanges(array $row, array $wanted): array
{
    $changes = [];
    foreach ($wanted as $field => $value) {
        $current = $row[$field] ?? null;
        if (is_string($value) === true) {
            $current = internValue($current);
        }

        if ($current !== $value) {
            $changes[$field] = $value;
        }
    }

    return $changes;
}

/**
 * Creates the row under its fixed uuid, or puts the missing fields on the row
 * that is there. Returns one line of what happened; $created gets the id of a
 * row it created.
 *
 * A pipelinq client or contact is created through pipelinq's contact-first
 * create, as its own forms do: both schemas require `contactsUid`, the uid of
 * the addressbook card pipelinq resolves or writes, which a plain object POST
 * cannot give. That route picks its own uuid, so the row is found again by its
 * stable key (name, address), not by uuid.
 */
function internEnsure(array $options, string $register, string $schema, ?array $row, string $uuid, array $wanted, string $label, ?string &$created = null): string
{
    $path = INTERN_OR.$register.'/'.$schema;
    if ($row === null) {
        if ($options['dry-run'] === true) {
            return "would create $label";
        }

        if ($register === 'pipelinq' && in_array($schema, ['client', 'contact'], true) === true) {
            [$status, $answer] = seedHttp($options, 'POST', '/index.php/apps/pipelinq/api/contacts-sync/create', ['objectType' => $schema, 'object' => $wanted]);
            $created = internId((array)($answer['object'] ?? []));
            if ($status >= 300 || $created === '') {
                $created = null;
                return "FAILED create $label $status ".seedShort($answer);
            }

            return "created $label";
        }

        [$status, $answer] = seedHttp($options, 'POST', $path, ['id' => $uuid] + $wanted);
        if ($status >= 300) {
            return "FAILED create $label $status ".seedShort($answer);
        }

        seedKeepUuid($options, ['key' => $label, 'register' => $register, 'schema' => $schema], $uuid, $answer);
        $created = $uuid;
        return "created $label";
    }

    $changes = internChanges($row, $wanted);
    if ($changes === []) {
        return "found $label";
    }

    $fields = implode(', ', array_keys($changes));
    if ($options['dry-run'] === true) {
        return "would change $label: $fields";
    }

    [$status, $answer] = seedHttp($options, 'PATCH', $path.'/'.internId($row), $changes);

    return $status < 300 ? "changed $label: $fields" : "FAILED change $label $status ".seedShort($answer);
}

/**
 * The Nextcloud account of a uid: its address and display name.
 *
 * @return array{email: string, name: string}|null
 */
function internUser(array $options, string $uid): ?array
{
    [$status, $answer] = seedHttp($options, 'GET', '/ocs/v2.php/cloud/users/'.rawurlencode($uid).'?format=json');
    if ($status !== 200) {
        return null;
    }

    $data = (array)($answer['ocs']['data'] ?? []);

    return ['email' => trim((string)($data['email'] ?? '')), 'name' => trim((string)($data['displayname'] ?? $uid))];
}

/**
 * The client: the one row named Conduction intern, else a new one.
 */
function internClient(array $options, array $support, string $supportUid): array
{
    $rows = internFind($options, 'pipelinq', 'client', ['name' => INTERN_NAME]);
    if (count($rows) > 1) {
        seedFail('More than one pipelinq client is named '.INTERN_NAME.': merge them first.');
    }

    $row     = $rows[0] ?? null;
    $uuid    = $row === null ? seedUuid('intern-client') : internId($row);
    $wanted  = [
        'name' => INTERN_NAME,
        'type' => 'organization',
        'portal' => $options['portal'],
        'accountOwner' => $supportUid,
        'lifecycleStage' => 'customer',
        'accountStatus' => 'active',
        'portalTeam' => [[
            'name' => $support['name'],
            'role' => 'Je aanspreekpunt bij Conduction',
            'actionLabel' => 'Nieuw ticket',
            'actionHref' => '/aanvragen',
        ]],
    ];
    if ($row === null) {
        $wanted += ['email' => 'info@conduction.nl', 'website' => 'https://conduction.nl', 'country' => 'NL', 'language' => 'nl', 'description' => 'Conduction zelf: interne projecten en het testen van Mijn Conduction.'];
    }

    $created = null;
    $line    = internEnsure($options, 'pipelinq', 'client', $row, $uuid, $wanted, 'client '.INTERN_NAME, $created);

    return ['uuid' => $created ?? $uuid, 'line' => $line];
}

/**
 * One person's contact under the client. A contact of another client that
 * carries the address is left alone and reported: portaliq would find two.
 *
 * @return array{line: string, linked: bool}
 */
function internContact(array $options, string $client, string $uid, array $user, bool $support): array
{
    $mine   = [];
    $others = [];
    foreach (internFind($options, 'pipelinq', 'contact', ['email' => $user['email']]) as $row) {
        if (internValue($row['client'] ?? '') === $client) {
            $mine[] = $row;
            continue;
        }

        $others[] = $row;
    }

    if ($others !== [] || count($mine) > 1) {
        $where = implode(', ', array_map(static fn (array $row): string => internId($row).' (client '.internValue($row['client'] ?? '').')', [...$others, ...$mine]));
        return ['line' => "CONFLICT contact $uid: {$user['email']} is already on $where; not linked", 'linked' => false];
    }

    $row    = $mine[0] ?? null;
    $uuid   = $row === null ? seedUuid('intern-contact-'.$uid) : internId($row);
    $wanted = ['client' => $client, 'email' => $user['email']];
    if ($row === null) {
        $wanted += ['name' => $user['name'], 'role' => $support === true ? 'Aanspreekpunt Conduction' : 'Medewerker Conduction', 'preferredChannel' => 'email', 'language' => 'nl'];
    }

    $line = internEnsure($options, 'pipelinq', 'contact', $row, $uuid, $wanted, "contact $uid");

    return ['line' => $line, 'linked' => str_starts_with($line, 'FAILED') === false];
}

/**
 * The portal account of one Nextcloud user, signing in with their own login.
 */
function internAccount(array $options, string $uid, array $user): string
{
    $rows = internFind($options, 'portaliq', 'portalAccount', ['subjectRef' => $uid]);
    $row  = $rows[0] ?? null;
    if ($row !== null) {
        $same = strcasecmp((string)($row['email'] ?? ''), $user['email']) === 0 && ($row['verifiedEmail'] ?? false) === true;
        if ($same === false) {
            return "CONFLICT account $uid: holds ".((string)($row['email'] ?? 'no address')).', '.(($row['verifiedEmail'] ?? false) === true ? 'verified' : 'unverified').", not {$user['email']} verified; not changed";
        }

        if (($row['audience'] ?? '') !== 'client' || ($row['status'] ?? 'active') !== 'active') {
            return "CONFLICT account $uid: audience ".($row['audience'] ?? '?').', status '.($row['status'] ?? '?').'; not changed';
        }

        return "found account $uid on {$options['portal']}";
    }

    if ($options['dry-run'] === true) {
        return "would provision account $uid on {$options['portal']} with {$user['email']}";
    }

    [$status, $answer] = seedHttp($options, 'POST', '/index.php/apps/portaliq/api/accounts/provision-user', [
        'portal' => $options['portal'],
        'uid' => $uid,
        'email' => $user['email'],
        'verifiedEmail' => true,
        'audience' => 'client',
        'displayName' => $user['name'],
    ]);

    return $status < 300 ? "provisioned account $uid on {$options['portal']} with {$user['email']}" : "FAILED provision $uid $status ".seedShort($answer);
}

/**
 * The environments that answer to --environment: by uuid, host, or sourceRef.
 *
 * @return array<int, array<string, mixed>>
 */
function internEnvironments(array $options): array
{
    $asked = strtolower((string)$options['environment']);
    [$status, $answer] = seedHttp($options, 'GET', INTERN_OR.'stackiq/clientEnvironment?_limit=500');
    if ($status >= 300) {
        seedFail("GET stackiq/clientEnvironment answered $status ".seedShort($answer));
    }

    return array_values(array_filter((array)($answer['results'] ?? []), static function (mixed $row) use ($asked): bool {
        if (is_array($row) === false) {
            return false;
        }

        $host = strtolower((string)($row['host'] ?? ''));

        return internId($row) === $asked
            || strtolower((string)($row['sourceRef'] ?? '')) === $asked
            || $host === $asked
            || str_starts_with($host, $asked.'.');
    }));
}

/**
 * Gives the client the environment: takes it when nobody holds it, else
 * mirrors it (its facts, apps, versions, checks and availability) under the
 * client. The other client's rows are read, never written.
 *
 * @return array<int, string>
 */
function internEnvironment(array $options, string $client): array
{
    $found = internEnvironments($options);
    if ($found === []) {
        return ["MISSING environment {$options['environment']}: no clientEnvironment has that uuid, host or sourceRef"];
    }

    $mirror = seedUuid('intern-env-'.strtolower((string)$options['environment']));
    foreach ($found as $row) {
        if (internValue($row['client'] ?? '') === $client) {
            return ['found environment '.($row['host'] ?? internId($row)).' for '.INTERN_NAME];
        }
    }

    foreach ($found as $row) {
        if (internValue($row['client'] ?? '') === '') {
            $wanted = ['client' => $client, 'clientName' => INTERN_NAME];
            if (in_array(($row['status'] ?? ''), ['active', 'suspended'], true) === false) {
                $wanted['status'] = 'active';
            }

            return [internEnsure($options, 'stackiq', 'clientEnvironment', $row, internId($row), $wanted, 'environment '.($row['host'] ?? internId($row)).' (held by no client)')];
        }
    }

    // Held by another client: mirror the richest one.
    usort($found, static fn (array $a, array $b): int => count((array)($b['apps'] ?? [])) <=> count((array)($a['apps'] ?? [])));
    $source = $found[0];
    $data   = internStrip($source);
    $data['client']     = $client;
    $data['clientName'] = INTERN_NAME;
    $data['status']     = 'active';
    $lines  = [];
    [$status, $current] = seedHttp($options, 'GET', INTERN_OR.'stackiq/clientEnvironment/'.$mirror);
    $lines[] = internEnsure($options, 'stackiq', 'clientEnvironment', $status === 200 ? (array)$current : null, $mirror, $data, 'environment mirror of '.($source['host'] ?? internId($source)));

    foreach (['environmentCheck', 'availabilityDay', 'backupRun'] as $schema) {
        [$status, $answer] = seedHttp($options, 'GET', INTERN_OR.'stackiq/'.$schema.'?'.http_build_query(['environment' => internId($source), '_limit' => 200]));
        $rows   = $status < 300 ? array_values(array_filter((array)($answer['results'] ?? []), static fn (mixed $row): bool => is_array($row) === true && internValue($row['environment'] ?? '') === internId($source))) : [];
        $counts = [];
        foreach ($rows as $row) {
            $uuid = seedUuid('intern-'.$schema.'-'.internId($row));
            [$there, $current] = seedHttp($options, 'GET', INTERN_OR.'stackiq/'.$schema.'/'.$uuid);
            $line   = internEnsure($options, 'stackiq', $schema, $there === 200 ? (array)$current : null, $uuid, ['environment' => $mirror, 'client' => $client] + internStrip($row), $schema);
            $what   = explode(' ', $line)[0].(str_starts_with($line, 'would') === true ? ' '.explode(' ', $line)[1] : '');
            $counts[$what] = ($counts[$what] ?? 0) + 1;
            if (str_starts_with($line, 'FAILED') === true) {
                $lines[] = $line;
            }
        }

        $parts = [];
        foreach ($counts as $what => $count) {
            $parts[] = "$count $what";
        }

        $lines[] = "$schema of the mirror: ".($parts === [] ? 'none at the source' : implode(', ', $parts));
    }

    return $lines;
}

/**
 * A row's own fields, without the metadata OpenRegister adds.
 *
 * @return array<string, mixed>
 */
function internStrip(array $row): array
{
    unset($row['@self'], $row['id'], $row['uuid'], $row['_self']);

    return $row;
}

/**
 * Reads back what --apply made and checks it. Returns the number of failures.
 */
function internVerify(array $options): int
{
    $failures = 0;
    $check    = static function (bool $ok, string $what) use (&$failures): void {
        $failures += (int)($ok === false);
        echo ($ok === true ? 'OK   ' : 'FAIL '), $what, "\n";
    };

    $clients = internFind($options, 'pipelinq', 'client', ['name' => INTERN_NAME]);
    $check(count($clients) === 1, 'one client named '.INTERN_NAME.' ('.count($clients).' found)');
    if (count($clients) !== 1) {
        return $failures;
    }

    $client  = $clients[0];
    $id      = internId($client);
    $support = (string)$options['support'];
    $team    = array_column((array)($client['portalTeam'] ?? []), 'name');
    $user    = internUser($options, $support);
    $check(($client['accountOwner'] ?? '') === $support, "account owner is $support (".(string)($client['accountOwner'] ?? 'none').')');
    $check($user !== null && in_array($user['name'], $team, true), "the portal team shows $support".($user !== null ? " ({$user['name']})" : ''));
    $check(($client['portal'] ?? '') === $options['portal'], "the client's portal is {$options['portal']}");

    foreach ($options['people'] as $uid) {
        $accounts = internFind($options, 'portaliq', 'portalAccount', ['subjectRef' => $uid]);
        $account  = $accounts[0] ?? null;
        $email    = (string)($account['email'] ?? '');
        $active   = $account !== null && ($account['status'] ?? 'active') === 'active' && ($account['audience'] ?? '') === 'client';
        $verified = $account !== null && ($account['verifiedEmail'] ?? false) === true && $email !== '';
        $contacts = $email === '' ? [] : internFind($options, 'pipelinq', 'contact', ['email' => $email]);
        $linked   = count($contacts) === 1 && internValue($contacts[0]['client'] ?? '') === $id;
        $check($active && $verified && $linked, "$uid resolves to ".INTERN_NAME.' ('
            .($account === null ? 'no portal account' : ($active === false ? 'account not an active client account' : ($verified === false ? 'address not verified' : count($contacts).' contact(s) with '.$email)))
            .')');
    }

    $environments = array_filter(internEnvironments($options), static fn (array $row): bool => internValue($row['client'] ?? '') === $id && in_array(($row['status'] ?? ''), ['active', 'suspended'], true));
    $check($environments !== [], "an active {$options['environment']} environment belongs to ".INTERN_NAME);

    return $failures;
}

/**
 * Runs the set-up. Only when the file is run, not when a test includes it.
 */
function internMain(array $argv): int
{
    $options = internOptions($argv);
    if ($options['verify'] === true) {
        return internVerify($options) > 0 ? 1 : 0;
    }

    echo $options['dry-run'] === true ? "Dry run: nothing is written. Add --apply to write.\n\n" : "Writing to {$options['base']}.\n\n";

    $users = [];
    $bad   = 0;
    foreach ($options['people'] as $uid) {
        $user = internUser($options, $uid);
        if ($user === null || $user['email'] === '') {
            echo "MISSING user $uid: ".($user === null ? 'no such Nextcloud user' : 'the account has no email address')."; skipped\n";
            $bad++;
            continue;
        }

        $users[$uid] = $user;
    }

    $support = $users[$options['support']] ?? seedFail("The support contact {$options['support']} has no usable Nextcloud account.");
    $client  = internClient($options, $support, (string)$options['support']);
    echo $client['line'], "\n";
    if (str_starts_with($client['line'], 'FAILED') === true) {
        echo "\nThe client is missing, so nothing is linked to it. Fix the error above and run again.\n";
        return 1;
    }

    foreach ($users as $uid => $user) {
        $contact = internContact($options, $client['uuid'], $uid, $user, $uid === $options['support']);
        echo $contact['line'], "\n";
        if ($contact['linked'] === false) {
            $bad++;
            continue;
        }

        $line = internAccount($options, $uid, $user);
        echo $line, "\n";
        $bad += (int)(str_starts_with($line, 'FAILED') || str_starts_with($line, 'CONFLICT'));
    }

    foreach (internEnvironment($options, $client['uuid']) as $line) {
        echo $line, "\n";
        $bad += (int)(str_starts_with($line, 'FAILED') || str_starts_with($line, 'MISSING'));
    }

    echo $bad === 0 ? "\nDone.\n" : "\n$bad problem(s), see above.\n";

    return $bad > 0 ? 1 : 0;
}

if (PHP_SAPI === 'cli' && realpath((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) {
    exit(internMain($argv));
}
