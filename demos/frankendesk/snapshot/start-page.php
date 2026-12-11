<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Fills three widgets of Inês's Today board through the apps' own APIs, on the
// web server seed.sh starts for it:
//
// - Documents: the Joint Office documents in /snapshot/documents, uploaded as
//   Inês, so they are her own recent work in the Activity app.
// - Customer questions: four open Pipelinq questions from the organisations
//   the office works for, assigned to Inês.
// - My papers for decision: three of Inês's decidiq decisions, each about one
//   of her cases and sent along the route "Agreement: peer review and team
//   lead approval" (Aoife Byrne, then Anneli Koskinen). The movie's route and
//   people (Matteo, then Lukas) stay for the hot-desking policy.
//
//   php start-page.php <base url> <demo password>

declare(strict_types=1);

[, $base, $password] = $argv + [null, null, null];
if ($base === null || $password === null) {
    fwrite(STDERR, "usage: php start-page.php <base url> <demo password>\n");
    exit(2);
}

$admin = ['admin', 'admin'];
$ines  = ['ines', $password];
$api   = $base.'/index.php/apps/openregister/api/objects';

/**
 * One HTTP request; returns the status and the decoded JSON body (or the raw body).
 *
 * @return array{0: int, 1: mixed}
 */
function call(string $method, string $url, array $who, $body=null, string $type='application/json'): array
{
    $headers = [
        'Authorization: Basic '.base64_encode($who[0].':'.$who[1]),
        'OCS-APIRequest: true',
        'Accept: application/json',
    ];
    if ($body !== null) {
        $headers[] = 'Content-Type: '.$type;
        if ($type === 'application/json') {
            $body = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
    }

    $context = stream_context_create(
        [
            'http' => [
                'method'        => $method,
                'header'        => implode("\r\n", $headers),
                'content'       => $body ?? '',
                'ignore_errors' => true,
                'timeout'       => 120,
            ],
        ]
    );
    $raw    = file_get_contents($url, false, $context);
    $status = 0;
    $lines  = function_exists('http_get_last_response_headers') ? (http_get_last_response_headers() ?? []) : ($http_response_header ?? []);
    foreach ($lines as $line) {
        if (preg_match('#^HTTP/\S+ (\d{3})#', $line, $m) === 1) {
            $status = (int) $m[1];
        }
    }

    $json = json_decode((string) $raw, true);
    return [$status, $json ?? $raw];
}

/** The id of an OpenRegister object, whatever shape it came in. */
function idOf($object): string
{
    if (is_array($object) === false) {
        return '';
    }

    return (string) ($object['id'] ?? $object['@self']['id'] ?? $object['uuid'] ?? '');
}

/** The first object of an OpenRegister list, or null. */
function first(string $url, array $who): ?array
{
    [$status, $body] = call('GET', $url, $who);
    $rows = is_array($body) ? ($body['results'] ?? []) : [];
    return ($status === 200 && $rows !== []) ? $rows[0] : null;
}

/** Creates an object and returns its id; stops the seed when it cannot. */
function create(string $url, array $who, array $data): string
{
    [$status, $body] = call('POST', $url, $who, $data);
    $id = idOf($body);
    if ($status >= 300 || $id === '') {
        echo "Could not create $url: $status ".json_encode($body)."\n";
        exit(1);
    }

    return $id;
}

/** Moves an object to another status; a ticket's lifecycle only lets it be created as new. */
function move(string $url, array $who, array $data, string $status): void
{
    [$code, $body] = call('PATCH', $url, $who, ['status' => $status]);
    if ($code >= 300) {
        [$code, $body] = call('PUT', $url, $who, ['status' => $status] + $data);
    }
    if ($code >= 300) {
        echo "Could not move $url to $status: $code ".json_encode($body)."\n";
        exit(1);
    }
}

// Documents. The last upload is the newest, so the policy draft heads the widget.
$documents = [
    'Onboarding checklist Stadt Freiburg.docx',
    'Occupancy figures November.xlsx',
    'Desk sensors fourth floor meeting notes.md',
    'Hot-desking policy draft 3.docx',
];
foreach ($documents as $name) {
    $content = file_get_contents('/snapshot/documents/'.$name);
    [$status] = call('PUT', $base.'/remote.php/dav/files/ines/'.rawurlencode($name), $ines, $content, 'application/octet-stream');
    if ($status >= 300) {
        echo ("Could not upload $name for ines: $status\n");
        exit(1);
    }

    echo "Uploaded $name for ines.\n";
    sleep(1);
}

// Customer questions. Stadt Freiburg is the example set's client; the other
// organisations are those of Inês's cases.
$freiburg = first($api.'/pipelinq/client?_search=Freiburg&_limit=1', $admin);
$client   = $freiburg !== null ? idOf($freiburg) : null;
$day      = static fn (int $days, string $time): string => (new DateTimeImmutable("$days days $time", new DateTimeZone('Europe/Amsterdam')))->format(DATE_ATOM);
$questions = [
    [
        'title'       => 'Backup location for Stadt Freiburg',
        'description' => 'Anja Schmitt, data protection officer of Stadt Freiburg, asks in which data centre the backups of the shared workplace are kept, and for how long, before she signs the data processing agreement.',
        'client'      => $client,
        'priority'    => 'high',
        'status'      => 'new',
        'channel'     => 'email',
        'occurredAt'  => $day(0, '08:40'),
    ],
    [
        'title'       => 'Euro-Office for 40 Freiburg workplaces',
        'description' => 'Klaus Berger asks whether the 40 workplaces with Euro-Office can start in January with the pilot group, or only when all 320 go live in February.',
        'client'      => $client,
        'priority'    => 'normal',
        'status'      => 'in_progress',
        'channel'     => 'phone',
        'occurredAt'  => $day(-1, '14:15'),
    ],
    [
        'title'       => 'Weekend support in the new SLA',
        'description' => 'Région Occitanie asks what the proposed change to its service level agreement means for support on Saturdays, when its offices for citizens are open.',
        'client'      => null,
        'priority'    => 'normal',
        'status'      => 'new',
        'channel'     => 'email',
        'occurredAt'  => $day(-1, '10:05'),
    ],
    [
        'title'       => 'Guest accounts for an external auditor',
        'description' => 'Ministério da Mobilidade wants to give an external auditor read access to two shared folders for three weeks, and asks how guest accounts work on the shared workplace. Waiting for the name and the dates.',
        'client'      => null,
        'priority'    => 'low',
        'status'      => 'awaiting_customer',
        'channel'     => 'email',
        'occurredAt'  => $day(-3, '16:30'),
    ],
];
foreach ($questions as $question) {
    $data = array_filter(
        $question + ['ticketType' => 'request', 'assignee' => 'ines', 'direction' => 'inbound'],
        static fn ($value): bool => $value !== null
    );
    $target = $data['status'];
    $data['status'] = 'new';
    $id = create($api.'/pipelinq/ticket', $admin, $data);
    if ($target !== 'new') {
        move($api.'/pipelinq/ticket/'.$id, $admin, $data, $target);
    }
    echo "Customer question for ines: {$question['title']} ($target)\n";
}

// Papers for decision, on a route of their own.
$routeId = create(
    $api.'/decidiq/approval-route',
    $admin,
    [
        'name'        => 'Agreement: peer review and team lead approval',
        'subjectType' => 'decision',
        'isDefault'   => false,
        'active'      => true,
        'description' => 'The route of an agreement with an organisation the office works for: a colleague of the unit reviews it, then the team lead approves it.',
        'steps'       => [
            ['order' => 1, 'stageType' => 'advisory', 'actorType' => 'person', 'actor' => 'aoife', 'mandatory' => true, 'label' => 'Peer review'],
            ['order' => 2, 'stageType' => 'decisive', 'actorType' => 'person', 'actor' => 'anneli', 'mandatory' => true, 'label' => 'Approval by the team lead'],
        ],
    ]
);
[, $route] = call('GET', $api.'/decidiq/approval-route/'.$routeId, $ines);

$papers = [
    [
        'case'  => '2026-0412',
        'label' => 'Onboarding Stadt Freiburg (2026-0412)',
        'title' => 'Data processing agreement with Stadt Freiburg',
        'text'  => 'The Joint Office processes the personal data of Stadt Freiburg\'s 320 users on the shared workplace. The agreement names the data centres, the backup term of 30 days and the sub-processors. Stadt Freiburg\'s data protection officer has read the draft.',
    ],
    [
        'case'  => '2026-0398',
        'label' => 'SLA change Région Occitanie (2026-0398)',
        'title' => 'Service level change for Région Occitanie',
        'text'  => 'Support for Région Occitanie moves from office hours to 08:00 to 20:00 on weekdays, with a standby on Saturdays. The monthly fee rises by 6 per cent from February.',
    ],
    [
        'case'  => '2026-0377',
        'label' => 'Access audit Joint Office (2026-0377)',
        'title' => 'Measures after the access audit',
        'text'  => 'The access audit found 14 accounts of people who have left and 3 shared administrator accounts. The measures: a monthly check of leavers against the staff portal, personal administrator accounts only, and two-factor sign-in for every administrator from January.',
    ],
];
foreach ($papers as $paper) {
    $case = first($api.'/dossiq/case?identifier='.rawurlencode($paper['case']).'&_limit=1', $admin);
    $data = [
        'title'                  => $paper['title'],
        'text'                   => $paper['text'],
        'decisionType'           => 'policy',
        'lifecycle'              => 'draft',
        'isPublished'            => 'internal',
        'securityClassification' => 'intern',
        'subjectLabel'           => $paper['label'],
        'legalBasis'             => 'Joint Office house rules for shared workplaces',
    ];
    if ($case !== null) {
        $data += ['sourceApp' => 'dossiq', 'subjectRegister' => 'dossiq', 'subjectSchema' => 'case', 'subjectId' => idOf($case)];
    }

    $decision = create($api.'/decidiq/decision', $ines, $data);
    [$status, $body] = call(
        'POST',
        $base.'/index.php/apps/decidiq/api/approval-routes/instantiate',
        $ines,
        ['route' => $route, 'subject' => $decision, 'subjectSchema' => 'decision']
    );
    if ($status < 300) {
        echo "Sent along the route: {$paper['title']}\n";
        continue;
    }

    // The widget reads the decision's route status; without a run it still
    // shows the paper as in the route.
    echo ("Could not send {$paper['title']} along the route ($status ".json_encode($body)."); marking it as in the route.\n");
    [$status] = call('PATCH', $api.'/decidiq/decision/'.$decision, $admin, ['approvalRouteStatus' => 'running', 'approvalRoute' => $routeId, 'approvalCurrentOrder' => 1]);
    if ($status >= 300) {
        echo ("Could not mark {$paper['title']} as in the route: $status\n");
        exit(1);
    }
}
