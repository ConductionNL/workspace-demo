<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The Deck board of the Nextcloud and OpenProject film (movies/op-connect,
// design-system preview/films/op-connect/SCRIPT.md), written through Deck's own
// services as Jesse Kramer, the project lead of the Wdto implementation who
// works in OpenProject in the film: "Implementatie Wdto" with the lists To do,
// Doing and Done. The card Wouter makes from Lieke Brouwer's mail ("Move the
// phase 2 deadline to 12 November") is the first in To do, with the mail and
// the work package in its description. The film's own screens of this board
// are drawn on the stage (image/stage/); this board is the seed they show.
//
// Jesse has no role in the ministry's other films, so his account is made here
// when the staff seed has not made it. The board is his alone: shared, it would
// appear in Wouter's Deck in the ministry film (movies/ministry), which this
// film must leave unchanged.
//
//   php /snapshot/op-connect-deck.php <demo password>   (as www-data, from seed.sh)

declare(strict_types=1);

require_once '/usr/src/nextcloud/lib/base.php';

use OCA\Deck\Service\AssignmentService;
use OCA\Deck\Service\BoardService;
use OCA\Deck\Service\CardService;
use OCA\Deck\Service\StackService;

$owner = 'jesse.kramer';
$password = $argv[1] ?? '';
$users = \OCP\Server::get(\OCP\IUserManager::class);
$user = $users->get($owner);
if ($user === null) {
	if ($password === '') {
		fwrite(STDERR, "No user $owner and no password to make one\n");
		exit(1);
	}
	$user = $users->createUser($owner, $password);
	$user->setDisplayName('Jesse Kramer');
	$user->setSystemEMailAddress('jesse.kramer@minvoorbeeldzaken.example');
	echo "User $owner made\n";
}
\OCP\Server::get(\OCP\IUserSession::class)->setUser($user);

$boards = \OCP\Server::get(BoardService::class);
$stacks = \OCP\Server::get(StackService::class);
$cards = \OCP\Server::get(CardService::class);
$assignments = \OCP\Server::get(AssignmentService::class);
foreach ([$boards, $stacks, $cards, $assignments] as $service) {
	if (method_exists($service, 'setUserId')) {
		$service->setUserId($owner);
	}
}

$title = 'Implementatie Wdto';
$board = $boards->create($title, $owner, '154273');

$day = static fn (string $when): \DateTime => new \DateTime($when);
$lists = [
	'To do' => [
		['Move the phase 2 deadline to 12 November', '+5 days 12:00',
			"Lieke asks whether the phase 2 deadline can move to 12 November, a week before the Wdto debate. Check with Jesse and Hans, then confirm in the thread.\n\n"
			. "Mail: Implementatieplan Wdto, fase 2: deadline Kamer (Lieke Brouwer, 6 messages, Wdto / Kamer)\n"
			. "Work package: PHASE #58412 Implementatieplan Wdto, fase 2"],
		['Confirm the phase 2 dates with Hans Koster', null, ''],
	],
	'Doing' => [
		['Consultation summary, Koepel Digitale Gemeenten', null, ''],
		['Milestone planning phase 2', '-1 day 12:00', ''],
	],
	'Done' => [
		['Implementation plan phase 2 reviewed', null, ''],
	],
];
$order = 0;
foreach ($lists as $list => $items) {
	$stack = $stacks->create($list, $board->getId(), $order++);
	foreach ($items as $i => [$cardTitle, $due, $description]) {
		$card = $cards->create($cardTitle, $stack->getId(), 'plain', $i, $owner, $description, $due === null ? null : $day($due));
		$assignments->assignUser($card->getId(), $owner);
	}
}
echo "Deck board {$board->getId()}: $title\n";
