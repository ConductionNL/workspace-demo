<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The Deck board of the Northwind setup, written through Deck's own services
// as Olivia Brandt: "Northwind rollout Voorbeeldzaken" with the lists To do,
// Doing and Done and their five cards, shared with Tom Achterberg. The card
// the film makes from Bas's mail ("Move kick-off to the afternoon") is the
// first in To do, with the mail and work package #58412 in its description.
// The same board is drawn on the stage (image/stage/deck.html).
//
//   php /snapshot/deck.php     (as www-data, from base/snapshot.sh's seed)

declare(strict_types=1);

require_once '/usr/src/nextcloud/lib/base.php';

use OCA\Deck\Db\Acl;
use OCA\Deck\Service\AssignmentService;
use OCA\Deck\Service\BoardService;
use OCA\Deck\Service\CardService;
use OCA\Deck\Service\StackService;

$owner = 'olivia.brandt';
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

$board = $boards->create('Northwind rollout Voorbeeldzaken', $owner, '21468b');
$boards->addAcl($board->getId(), Acl::PERMISSION_TYPE_USER, 'tom.achterberg', true, false, false);

$day = static fn (string $when): \DateTime => new \DateTime($when);
$lists = [
	'To do' => [
		['Move kick-off to the afternoon', 'olivia.brandt', '+8 days 12:00',
			"Bas asks whether the kick-off on 2 November can move to the afternoon. Check with Tom and the planning department, then confirm in the thread.\n\n"
			. "Mail: Rollout plan phase 2, Voorbeeldzaken (Bas Hendriks, 6 messages)\n"
			. "Work package: #58412 Link Nextcloud project folders on rollout"],
		['Confirm phase 2 start with the planning department', 'olivia.brandt', null, ''],
	],
	'Doing' => [
		['Keycloak realm export for Voorbeeldzaken', 'tom.achterberg', '+2 days 12:00', ''],
		['Folder template for the Voorbeeldzaken realm', 'tom.achterberg', null, ''],
	],
	'Done' => [
		['Rollout plan phase 2 reviewed', 'olivia.brandt', null, ''],
	],
];
$order = 0;
foreach ($lists as $title => $items) {
	$stack = $stacks->create($title, $board->getId(), $order++);
	foreach ($items as $i => [$cardTitle, $who, $due, $description]) {
		$card = $cards->create($cardTitle, $stack->getId(), 'plain', $i, $owner, $description, $due === null ? null : $day($due));
		$assignments->assignUser($card->getId(), $who);
	}
}
echo "Deck board {$board->getId()}: Northwind rollout Voorbeeldzaken\n";
