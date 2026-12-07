<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The Deck board of the Nextcloud and OpenProject film (movies/op-connect),
// written through Deck's own services as Hans Koster, who leads the Wdto
// implementation: "Implementatie Wdto, fase 2" with the lists Te doen, Bezig
// and Klaar. The card the film makes from Yasmin Bouzid's mail ("Voortgangsbrief
// fase 2 twee weken eerder") is the first in Te doen, with the mail and the work
// package in its description. The film's own screens of this board are drawn on
// the stage; this board is the seed they show.
//
// The board is Hans's alone: shared, it would appear in Wouter's Deck in the
// ministry film (movies/ministry), which this film must leave unchanged.
//
//   php /snapshot/op-connect-deck.php     (as www-data, from seed.sh)

declare(strict_types=1);

require_once '/usr/src/nextcloud/lib/base.php';

use OCA\Deck\Service\AssignmentService;
use OCA\Deck\Service\BoardService;
use OCA\Deck\Service\CardService;
use OCA\Deck\Service\StackService;

$owner = 'hans.koster';
$user = \OCP\Server::get(\OCP\IUserManager::class)->get($owner);
if ($user === null) {
	fwrite(STDERR, "No user $owner\n");
	exit(1);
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

$title = 'Implementatie Wdto, fase 2';
$board = $boards->create($title, $owner, '154273');

$day = static fn (string $when): \DateTime => new \DateTime($when);
$lists = [
	'Te doen' => [
		['Voortgangsbrief fase 2 twee weken eerder', '+6 days 12:00',
			"De vaste Kamercommissie wil de voortgangsbrief over fase 2 twee weken eerder, vóór het commissiedebat. Haal de mijlpaal in het implementatieplan naar voren en laat Yasmin de nieuwe datum weten.\n\n"
			. "Mail: Implementatieplan Wdto, fase 2 (Yasmin Bouzid, 4 berichten)\n"
			. "Werkpakket: Implementatieplan Wdto, fase 2"],
		['Startbijdrage vroege aansluiters voorleggen', null, ''],
	],
	'Bezig' => [
		['Overzicht vroege aansluiters verwerken', '+2 days 12:00', ''],
		['Aansluitprotocol voor de drie regio\'s', null, ''],
	],
	'Klaar' => [
		['Implementatieplan fase 2 vastgesteld', null, ''],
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
