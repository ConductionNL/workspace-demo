<?php

/**
 * Seeds the demo client of one client portal (Mijn Conduction or Mijn
 * commonground.nu) into any Nextcloud over HTTP only: OpenRegister's objects
 * API and portaliq's provisioning API, no occ and no SQL.
 *
 *   PORTAL_SEED_PASSWORD=... php demos/conduction/portal-seed/seed.php \
 *       --base https://cloud.example.nl --user admin --portal mijn-conduction \
 *       [--contact-email name@example.nl] [--account <uid>] \
 *       [--staff noor=<uid>,jules=<uid>] [--without ARInvoice,CustomerMaster] \
 *       [--story <file>] [--dry-run] [--remove]
 *
 * Every object of the story gets a fixed uuid derived from its key, so a
 * second run updates what the first one wrote and never duplicates it, and
 * --remove deletes exactly those objects. Dates in the story are relative to
 * the day of the run.
 *
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

declare(strict_types=1);

const SEED_NAMESPACE = '6f1c3a52-9d0e-4b7a-8a51-2f4e5c6d7e80';
const SEED_TIMEZONE  = 'Europe/Amsterdam';

/**
 * The options of the command line, or a usage error.
 *
 * @param array<int, string> $argv The arguments.
 *
 * @return array<string, mixed>
 */
function seedOptions(array $argv): array
{
    $options = ['staff' => [], 'without' => [], 'dry-run' => false, 'remove' => false];
    $flags   = ['dry-run', 'remove'];
    $values  = ['base', 'user', 'portal', 'contact-email', 'account', 'staff', 'story', 'without'];
    for ($i = 1; $i < count($argv); $i++) {
        $name = ltrim($argv[$i], '-');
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

        $value ??= ($argv[++$i] ?? seedFail("Option --$name needs a value."));
        if ($name === 'without') {
            $options['without'] = array_values(array_filter(array_map('trim', explode(',', $value))));
            continue;
        }

        if ($name === 'staff') {
            foreach (array_filter(explode(',', $value)) as $pair) {
                [$role, $uid] = array_pad(explode('=', $pair, 2), 2, '');
                $options['staff'][trim($role)] = trim($uid);
            }
            continue;
        }

        $options[$name] = $value;
    }

    foreach (['base', 'user', 'portal'] as $required) {
        if (($options[$required] ?? '') === '') {
            seedFail("Option --$required is required.");
        }
    }

    $options['base'] = rtrim((string)$options['base'], '/');
    $options['story'] ??= __DIR__.'/'.$options['portal'].'.json';
    $options['password'] = (string)getenv('PORTAL_SEED_PASSWORD');
    if ($options['password'] === '' && $options['dry-run'] === false) {
        seedFail('Set PORTAL_SEED_PASSWORD to the password (or app password) of --user.');
    }

    return $options;
}

/**
 * Stops with a message on stderr.
 */
function seedFail(string $message): never
{
    fwrite(STDERR, $message."\n");
    exit(1);
}

/**
 * The fixed uuid (version 5) of a story key.
 */
function seedUuid(string $key): string
{
    $namespace = hex2bin(str_replace('-', '', SEED_NAMESPACE));
    $hash      = sha1($namespace.'portal-seed/'.$key);
    $hex       = substr($hash, 0, 12).'5'.substr($hash, 13, 3)
        .dechex((hexdec($hash[16]) & 0x3) | 0x8).substr($hash, 17, 15);

    return sprintf('%s-%s-%s-%s-%s', substr($hex, 0, 8), substr($hex, 8, 4), substr($hex, 12, 4), substr($hex, 16, 4), substr($hex, 20, 12));
}

/**
 * One date expression of the story, resolved against today.
 *
 * {{date:N}} and {{datetime:N HH:MM}} are N days from today; N@thu is the
 * first Thursday on or after that day; m-N+D is day D after the first of the
 * month N months back (m+N+D: N months ahead); {{month:m-N}} is that month as YYYY-MM.
 */
function seedDate(string $kind, string $expression, DateTimeImmutable $today): string
{
    $time = '00:00';
    if (preg_match('/^(\S+)\s+(\d{1,2}:\d{2})$/', $expression, $parts) === 1) {
        [, $expression, $time] = $parts;
    }

    if (preg_match('/^m([+-]\d+)(?:\+(\d+))?$/', $expression, $month) === 1) {
        $day = $today->modify('first day of this month')->modify(sprintf('%+d months', (int)$month[1]));
        if ($kind === 'month') {
            return $day->format('Y-m');
        }

        $day = $day->modify('+'.(int)($month[2] ?? 0).' days');
    } elseif (preg_match('/^(-?\d+)(?:@(mon|tue|wed|thu|fri|sat|sun))?$/', $expression, $offset) === 1) {
        $day = $today->modify(sprintf('%+d days', (int)$offset[1]));
        if (($offset[2] ?? '') !== '' && strtolower($day->format('D')) !== $offset[2]) {
            $day = $day->modify('next '.$offset[2]);
        }
    } else {
        seedFail("Unknown date expression {{{$kind}:$expression}}.");
    }

    [$hour, $minute] = array_map('intval', explode(':', $time));
    $moment = $day->setTime($hour, $minute);

    return match ($kind) {
        'date' => $moment->format('Y-m-d'),
        'month' => $moment->format('Y-m'),
        default => $moment->format(DATE_ATOM),
    };
}

/**
 * The story's data with every placeholder resolved. A staff placeholder
 * without a mapped uid drops its field (or its list entry).
 *
 * @param mixed                 $value The value.
 * @param array<string, string> $staff Story role to uid on the target instance.
 */
function seedResolve(mixed $value, DateTimeImmutable $today, array $staff): mixed
{
    if (is_array($value) === true) {
        $out = [];
        foreach ($value as $key => $item) {
            $resolved = seedResolve($item, $today, $staff);
            if ($resolved === null && $item !== null) {
                continue;
            }

            $out[$key] = $resolved;
        }

        return array_is_list($value) === true ? array_values($out) : $out;
    }

    if (is_string($value) === false || str_contains($value, '{{') === false) {
        return $value;
    }

    if (preg_match('/^\{\{staff:([a-z]+)\}\}$/', $value, $role) === 1) {
        return (($staff[$role[1]] ?? '') === '') ? null : $staff[$role[1]];
    }

    return preg_replace_callback(
        '/\{\{(ref|date|datetime|month):([^}]+)\}\}/',
        static fn (array $m): string => $m[1] === 'ref' ? seedUuid($m[2]) : seedDate($m[1], $m[2], $today),
        $value
    );
}

/**
 * One HTTP call with basic auth; returns [status, decoded body].
 *
 * @param array<string, mixed>|null $body The JSON body.
 *
 * @return array{0: int, 1: mixed}
 */
function seedHttp(array $options, string $method, string $path, ?array $body = null): array
{
    $curl = curl_init($options['base'].$path);
    curl_setopt_array($curl, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_USERPWD => $options['user'].':'.$options['password'],
        CURLOPT_HTTPHEADER => ['OCS-APIRequest: true', 'Accept: application/json', 'Content-Type: application/json'],
        CURLOPT_TIMEOUT => 60,
    ]);
    if ($body !== null) {
        curl_setopt($curl, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }

    // A busy database answers 503: wait and try again, a few times.
    for ($try = 1; $try <= 5; $try++) {
        $raw    = curl_exec($curl);
        $status = (int)curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        if ($raw === false) {
            seedFail("$method $path failed: ".curl_error($curl));
        }

        if ($status !== 503) {
            break;
        }

        sleep($try * 2);
    }

    return [$status, json_decode((string)$raw, true) ?? $raw];
}

/**
 * The objects path of one object, or of its schema when $uuid is empty.
 */
function seedPath(array $object, string $uuid = ''): string
{
    $path = '/index.php/apps/openregister/api/objects/'.rawurlencode($object['register']).'/'.rawurlencode($object['schema']);

    return $uuid === '' ? $path : $path.'/'.$uuid;
}

/**
 * Writes one object: creates it under its fixed uuid, or updates it when it
 * is there. A state field under a lifecycle is walked to its value through
 * the schema's own transitions, since OpenRegister refuses to create a row
 * in a later state or to jump between states. Returns what happened.
 */
function seedWrite(array $options, array $object, string $uuid, array $data): string
{
    [$status, $current] = seedHttp($options, 'GET', seedPath($object, $uuid));
    if ($status === 200) {
        if ($options['dry-run'] === true) {
            return 'would update';
        }

        return seedUpdate($options, $object, $uuid, $data, $current, 'updated');
    }

    if ($options['dry-run'] === true) {
        return 'would create';
    }

    [$post, $answer] = seedHttp($options, 'POST', seedPath($object), ['id' => $uuid] + $data);
    $refusal = (array)($answer['errors'] ?? []);
    if ($post === 422 && ($refusal['code'] ?? '') === 'lifecycle-invalid-initial') {
        $start = [$refusal['field'] => $refusal['initial']] + $data;
        [$post, $answer] = seedHttp($options, 'POST', seedPath($object), ['id' => $uuid] + $start);
        if ($post < 300) {
            seedKeepUuid($options, $object, $uuid, $answer);
            return seedUpdate($options, $object, $uuid, $data, $answer, 'created');
        }
    }

    if ($post >= 300) {
        return 'FAILED create '.$post.' '.seedShort($answer);
    }

    seedKeepUuid($options, $object, $uuid, $answer);
    return 'created';
}

/**
 * Stops when the instance did not keep the given uuid, after taking the row
 * out again: a second run would otherwise add another one.
 */
function seedKeepUuid(array $options, array $object, string $uuid, mixed $answer): void
{
    $written = (string)($answer['id'] ?? $answer['uuid'] ?? $answer['@self']['id'] ?? '');
    if ($written !== $uuid) {
        seedHttp($options, 'DELETE', seedPath($object, $written));
        seedFail("OpenRegister gave {$object['key']} uuid $written instead of $uuid; nothing of it is kept.");
    }
}

/**
 * Puts the story's data on an existing row, walking a lifecycle state field
 * one declared transition at a time when it has to change.
 */
function seedUpdate(array $options, array $object, string $uuid, array $data, mixed $current, string $done): string
{
    [$put, $answer] = seedHttp($options, 'PUT', seedPath($object, $uuid), $data);
    $refusal = (array)($answer['errors'] ?? []);
    if ($put === 422 && ($refusal['code'] ?? '') === 'lifecycle-invalid-transition') {
        $field = (string)$refusal['field'];
        $path  = seedStatePath(seedLifecycle($options, $object), (string)$refusal['from'], (string)$data[$field]);
        if ($path === null) {
            return "FAILED update: no transitions lead from {$refusal['from']} to {$data[$field]}";
        }

        foreach ($path as $step) {
            [$put, $answer] = seedHttp($options, 'PUT', seedPath($object, $uuid), [$field => $step] + $data);
            if ($put >= 300) {
                return "FAILED update at $field=$step ".$put.' '.seedShort($answer);
            }
        }
    }

    return $put < 300 ? $done : 'FAILED update '.$put.' '.seedShort($answer);
}

/**
 * The lifecycle the object's schema declares (x-openregister-lifecycle), read once per schema.
 *
 * @return array<string, mixed>
 */
function seedLifecycle(array $options, array $object): array
{
    static $lifecycles = null;
    if ($lifecycles === null) {
        [, $answer] = seedHttp($options, 'GET', '/index.php/apps/openregister/api/schemas?_limit=5000');
        $lifecycles = [];
        foreach ((array)($answer['results'] ?? $answer) as $schema) {
            $slug = (string)(is_array($schema) === true ? ($schema['slug'] ?? '') : '');
            if ($slug !== '' && isset($lifecycles[$slug]) === false) {
                $lifecycles[$slug] = (array)($schema['configuration']['x-openregister-lifecycle'] ?? []);
            }
        }
    }

    return ($lifecycles[$object['schema']] ?? []);
}

/**
 * The states to pass through, the target last, to get from one state to
 * another by the lifecycle's transitions (shortest way), or null when none
 * leads there.
 *
 * @return array<int, string>|null
 */
function seedStatePath(array $lifecycle, string $from, string $to): ?array
{
    $next = [];
    foreach ((array)($lifecycle['transitions'] ?? []) as $transition) {
        foreach ((array)($transition['from'] ?? []) as $source) {
            $next[(string)$source][] = (string)($transition['to'] ?? '');
        }
    }

    $queue = [[$from]];
    $seen  = [$from => true];
    while ($queue !== []) {
        $path = array_shift($queue);
        $last = end($path);
        if ($last === $to) {
            return array_slice($path, 1);
        }

        foreach ($next[$last] ?? [] as $state) {
            if (isset($seen[$state]) === false) {
                $seen[$state] = true;
                $queue[]      = [...$path, $state];
            }
        }
    }

    return null;
}

/**
 * A short text of an error answer.
 */
function seedShort(mixed $answer): string
{
    $text = is_string($answer) === true ? $answer : json_encode($answer, JSON_UNESCAPED_UNICODE);

    return mb_substr((string)$text, 0, 300);
}

/**
 * Gives the account a portal account on the portal with the contact's
 * address as its verified address, so portaliq links it to the client.
 */
function seedAccount(array $options, string $email): string
{
    if ($options['dry-run'] === true) {
        return "would provision {$options['account']} on {$options['portal']} with $email";
    }

    [$status, $answer] = seedHttp($options, 'POST', '/index.php/apps/portaliq/api/accounts/provision-user', [
        'portal' => $options['portal'],
        'uid' => $options['account'],
        'email' => $email,
        'verifiedEmail' => true,
        'audience' => 'client',
    ]);

    return $status < 300 ? "provisioned {$options['account']} on {$options['portal']} with $email" : "FAILED provision $status ".seedShort($answer);
}

/**
 * The client role field changes that make a portal account hold $role, or
 * none when it already does. Anything but administrator is stored as member,
 * as portaliq itself does.
 *
 * @return array<string, string>
 */
function seedRoleChanges(array $account, string $role): array
{
    $role = $role === 'administrator' ? 'administrator' : 'member';

    return ($account['clientRole'] ?? '') === $role ? [] : ['clientRole' => $role];
}

/**
 * Makes the seeded account a client administrator of its organisation. The
 * account belongs to the story's main contact, who manages the portal for the
 * client; keepiq hands credentials only to a client administrator, and the
 * team page offers invitations only to one.
 */
function seedAccountRole(array $options, string $role = 'administrator'): string
{
    $uid = (string)$options['account'];
    if ($options['dry-run'] === true) {
        return "would make $uid a client $role on {$options['portal']}";
    }

    $path = '/index.php/apps/openregister/api/objects/portaliq/portalAccount';
    [$status, $answer] = seedHttp($options, 'GET', $path.'?'.http_build_query(['subjectRef' => $uid, '_limit' => 50]));
    if ($status >= 300) {
        return "FAILED role $uid: GET portaliq/portalAccount answered $status ".seedShort($answer);
    }

    $rows = array_values(array_filter(
        (array)($answer['results'] ?? []),
        static fn (mixed $row): bool => is_array($row) === true && strcasecmp((string)($row['subjectRef'] ?? ''), $uid) === 0
    ));
    if (count($rows) !== 1) {
        return "FAILED role $uid: ".count($rows).' portal accounts hold this subject';
    }

    $changes = seedRoleChanges($rows[0], $role);
    if ($changes === []) {
        return "found $uid already a client $role";
    }

    $id = (string)($rows[0]['@self']['id'] ?? $rows[0]['id'] ?? '');
    [$status, $answer] = seedHttp($options, 'PATCH', $path.'/'.$id, $changes);

    return $status < 300 ? "made $uid a client $role" : "FAILED role $uid $status ".seedShort($answer);
}

/**
 * Runs the seed. Only when the file is run, not when a test includes it.
 */
function seedMain(array $argv): int
{
    $options = seedOptions($argv);
    $story   = json_decode((string)@file_get_contents($options['story']), true);
    if (is_array($story) === false || is_array($story['objects'] ?? null) === false) {
        seedFail("No story at {$options['story']}.");
    }

    if (($story['portal'] ?? '') !== $options['portal']) {
        seedFail("The story {$options['story']} is for portal '".($story['portal'] ?? '')."', not '{$options['portal']}'.");
    }

    $today   = new DateTimeImmutable('today', new DateTimeZone(SEED_TIMEZONE));
    $objects = array_values(array_filter(
        $story['objects'],
        static fn (array $object): bool => in_array($object['schema'], $options['without'], true) === false
    ));
    $counts  = [];
    $failed  = 0;
    $skipped = [];

    if ($options['remove'] === true) {
        foreach (array_reverse($objects) as $object) {
            $uuid = seedUuid($object['key']);
            $what = 'absent';
            [$status] = seedHttp($options, 'GET', seedPath($object, $uuid));
            if ($status === 200) {
                $what = 'would delete';
                if ($options['dry-run'] === false) {
                    [$delete, $answer] = seedHttp($options, 'DELETE', seedPath($object, $uuid));
                    $what = $delete < 300 ? 'deleted' : 'FAILED delete '.$delete.' '.seedShort($answer);
                    if ($delete === 403) {
                        // A schema under archival keeps its rows; once the client and
                        // its contacts are gone no portal account reaches them.
                        $what = 'kept (schema forbids deleting)';
                    }
                }
            }

            $failed += (int)str_starts_with($what, 'FAILED');
            $counts[$object['schema']][$what] = ($counts[$object['schema']][$what] ?? 0) + 1;
            printf("%-14s %s/%s %s\n", $what, $object['schema'], $object['key'], $uuid);
        }
    } else {
        foreach ($objects as $object) {
            $uuid = seedUuid($object['key']);
            $data = seedResolve($object['data'], $today, $options['staff']);
            if ($object['key'] === ($story['mainContact'] ?? '') && ($options['contact-email'] ?? '') !== '') {
                $data['email'] = $options['contact-email'];
            }

            $key = $object['register'].'/'.$object['schema'];
            if (isset($skipped[$key]) === false) {
                [$status] = seedHttp($options, 'GET', seedPath($object).'?_limit=1');
                $skipped[$key] = $status === 404;
            }

            $what = 'skipped (no such register or schema)';
            if ($skipped[$key] === false) {
                $what = seedWrite($options, $object, $uuid, $data);
            }

            $failed += (int)str_starts_with($what, 'FAILED');
            $counts[$object['schema']][$what] = ($counts[$object['schema']][$what] ?? 0) + 1;
            printf("%-14s %s/%s %s\n", $what, $object['schema'], $object['key'], $uuid);
        }

        if (($options['account'] ?? '') !== '') {
            $email = (string)($options['contact-email'] ?? '');
            foreach ($objects as $object) {
                if ($email === '' && $object['key'] === ($story['mainContact'] ?? '')) {
                    $email = (string)($object['data']['email'] ?? '');
                }
            }

            $line    = seedAccount($options, $email);
            $failed += (int)str_starts_with($line, 'FAILED');
            echo $line, "\n";
            if (str_starts_with($line, 'FAILED') === false) {
                $line    = seedAccountRole($options);
                $failed += (int)str_starts_with($line, 'FAILED');
                echo $line, "\n";
            }
        }
    }

    echo "\nPer schema:\n";
    ksort($counts);
    foreach ($counts as $schema => $whats) {
        $parts = [];
        foreach ($whats as $what => $count) {
            $parts[] = "$count $what";
        }

        printf("  %-20s %s\n", $schema, implode(', ', $parts));
    }

    return $failed > 0 ? 1 : 0;
}

if (PHP_SAPI === 'cli' && realpath((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__) {
    exit(seedMain($argv));
}
