<?php

/**
 * Checks the parts of seed.php that need no instance: dates, uuids, the
 * placeholders and the two stories. Run with `php demos/conduction/portal-seed/test.php`.
 *
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

declare(strict_types=1);

require __DIR__.'/seed.php';

$failures = 0;
$check    = static function (string $name, mixed $actual, mixed $expected) use (&$failures): void {
    if ($actual === $expected) {
        echo "ok   $name\n";
        return;
    }

    $failures++;
    echo "FAIL $name: ".var_export($actual, true).' is not '.var_export($expected, true)."\n";
};

$today = new DateTimeImmutable('2026-12-20', new DateTimeZone(SEED_TIMEZONE));

$check('a day back', seedDate('date', '-1003', $today), '2024-03-22');
$check('a moment back', seedDate('datetime', '-3 11:20', $today), '2026-12-17T11:20:00+01:00');
$check('the next Thursday', seedDate('datetime', '1@thu 20:00', $today), '2026-12-24T20:00:00+01:00');
$check('a weekday that is already the day', seedDate('date', '4@thu', $today), '2026-12-24');
$check('a month back, first day', seedDate('date', 'm-23+0', $today), '2025-01-01');
$check('a month back, as a month', seedDate('month', 'm-2', $today), '2026-10');
$check('a day in a month back', seedDate('datetime', 'm-1+13 10:00', $today), '2026-11-14T10:00:00+01:00');
$check('a month ahead, first day', seedDate('date', 'm+1+0', $today), '2027-01-01');

$check('the uuid is fixed', seedUuid('cd-client-zuiddrecht'), seedUuid('cd-client-zuiddrecht'));
$check('the uuid differs per key', seedUuid('a') === seedUuid('b'), false);
$check('the uuid is a version 5 uuid', preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', seedUuid('x')), 1);

$resolved = seedResolve(
    ['client' => '{{ref:k}}', 'assignee' => '{{staff:noor}}', 'collaborators' => ['{{staff:noor}}', '{{staff:sam}}'], 'at' => '{{date:0}}', 'none' => null],
    $today,
    ['sam' => 'sam.pieters']
);
$check('a reference is the uuid of its key', $resolved['client'], seedUuid('k'));
$check('unmapped staff drops the field', array_key_exists('assignee', $resolved), false);
$check('unmapped staff drops the list entry', $resolved['collaborators'], ['sam.pieters']);
$check('a date resolves', $resolved['at'], '2026-12-20');
$check('a null stays', array_key_exists('none', $resolved), true);

$lifecycle = ['transitions' => [
    'start' => ['from' => ['new'], 'to' => 'in_progress'],
    'await' => ['from' => ['new', 'in_progress'], 'to' => 'awaiting_customer'],
    'resolve' => ['from' => 'in_progress', 'to' => 'resolved'],
]];
$check('a direct transition is one step', seedStatePath($lifecycle, 'new', 'awaiting_customer'), ['awaiting_customer']);
$check('a later state is walked to', seedStatePath($lifecycle, 'new', 'resolved'), ['in_progress', 'resolved']);
$check('an unreachable state has no way', seedStatePath($lifecycle, 'resolved', 'new'), null);
$check('the same state needs no step', seedStatePath($lifecycle, 'new', 'new'), []);

$check('a member becomes administrator', seedRoleChanges(['clientRole' => 'member'], 'administrator'), ['clientRole' => 'administrator']);
$check('an account without a role becomes administrator', seedRoleChanges([], 'administrator'), ['clientRole' => 'administrator']);
$check('an administrator stays as it is', seedRoleChanges(['clientRole' => 'administrator'], 'administrator'), []);
$check('any other role is stored as member', seedRoleChanges(['clientRole' => 'administrator'], 'owner'), ['clientRole' => 'member']);

foreach (['mijn-conduction', 'mijn-commonground'] as $portal) {
    $story = json_decode((string)file_get_contents(__DIR__."/$portal.json"), true);
    $keys  = array_column($story['objects'], 'key');
    $check("$portal: the story names its portal", $story['portal'], $portal);
    $check("$portal: keys are unique", count($keys), count(array_unique($keys)));
    $check("$portal: the client is in the story", in_array($story['client'], $keys, true), true);
    $check("$portal: the main contact is in the story", in_array($story['mainContact'], $keys, true), true);
    preg_match_all('/\{\{ref:([a-z0-9-]+)\}\}/', json_encode($story['objects']), $refs);
    $check("$portal: every reference is in the story", array_values(array_diff(array_unique($refs[1]), $keys)), []);
    $text = json_encode(seedResolve($story['objects'], $today, []));
    $check("$portal: no placeholder is left", str_contains((string)$text, '{{'), false);
    $schemas     = array_column($story['objects'], 'schema');
    $environment = array_search('clientEnvironment', $schemas, true);
    $tickets     = array_filter($story['objects'], static fn (array $row): bool => $row['schema'] === 'ticket');
    // pipelinq writes a ticket's 'Hoort bij' from its environment on save, so the environment comes first.
    $check("$portal: the environment is created before the first ticket", $environment < array_key_first($tickets), true);
    $check(
        "$portal: every ticket names the client's environment",
        array_values(array_unique(array_map(static fn (array $row): string => (string)($row['data']['environment'] ?? ''), $tickets))),
        ['{{ref:'.$story['objects'][$environment]['key'].'}}']
    );
}

exit($failures > 0 ? 1 : 0);
