<?php
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The parts of a demo that follow the day it is opened: the calendar, the
// weather and the mail. Runs as www-data inside the Nextcloud container.
//
//   php workday.php seed <workday.json>   snapshot: calendars, events, weather
//   php workday.php first-start           events to today, a Mail account per user
//   php workday.php mail-sync             fetches the mail into the Mail app
//
// workday.json:
//   {"timezone": "Europe/Amsterdam", "calendarName": "Personal",
//    "weather": {"address": "...", "lat": 51.8, "lon": 4.7, "altitude": 1},
//    "calendars": {"<uri>": "<display name>"},
//    "events": {"<uid>": [{"day": 0, "start": "09:00", "end": "09:15",
//                          "title": "...", "location": "...", "description": "...",
//                          "calendar": "<uri>"}]}}
//    "todos": {"<uid>": [{"day": 0, "time": "17:00", "title": "...", "status": "NEEDS-ACTION|IN-PROCESS|COMPLETED",
//                         "description": "...", "calendar": "<uri>"}]}}
// A to-do goes into a calendar that holds to-dos only (created with the
// component set VTODO; "personal" refuses them), due "day" days from the
// snapshot, at "time" (default 17:00).
// An event goes into the person's calendar "calendar" (default "personal", named
// "calendarName"); another uri is created with its name from "calendars".
// "day" counts from the day of the snapshot; the first start moves every
// event by the days since then, so "day": 0 is the day the demo starts.

require '/usr/src/nextcloud/lib/base.php';

use OCA\DAV\CalDAV\CalDavBackend;
use Sabre\CalDAV\Xml\Property\SupportedCalendarComponentSet;
use Sabre\VObject\Component\VCalendar;
use Sabre\VObject\Reader;

const UID_PREFIX = 'workspace-demo-';
const BAKED = 'X-WORKSPACE-DEMO-DAY';

/** Every account with an email address but admin: the people of the demo. */
function people(): array {
	$people = [];
	\OCP\Server::get(\OCP\IUserManager::class)->callForAllUsers(static function (\OCP\IUser $user) use (&$people): void {
		if ($user->getUID() !== 'admin' && (string)$user->getEMailAddress() !== '') {
			$people[$user->getUID()] = $user;
		}
	});
	return $people;
}

/**
 * The id of the person's calendar at $uri, created with $name when missing, and
 * emptied of the demo's earlier events and Nextcloud's example event.
 */
function calendarOf(CalDavBackend $caldav, string $principal, string $uri, string $name, ?string $component = null): int {
	$calendar = $caldav->getCalendarByUri($principal, $uri);
	$properties = ['{DAV:}displayname' => $name];
	if ($component !== null) {
		$properties['{urn:ietf:params:xml:ns:caldav}supported-calendar-component-set'] = new SupportedCalendarComponentSet([$component]);
	}
	$id = $calendar === null
		? $caldav->createCalendar($principal, $uri, $properties)
		: (int)$calendar['id'];
	// Nextcloud's example event sits a week after the snapshot; it is not part of the story.
	foreach ($caldav->getCalendarObjects($id) as $object) {
		$data = (string)($caldav->getCalendarObject($id, $object['uri'])['calendardata'] ?? '');
		if (str_contains($data, 'UID:' . UID_PREFIX) || str_contains($data, 'SUMMARY:Example event')) {
			$caldav->deleteCalendarObject($id, $object['uri'], CalDavBackend::CALENDAR_TYPE_CALENDAR, true);
		}
	}
	return $id;
}

function seed(string $file): void {
	$spec = json_decode((string)file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
	$zone = new DateTimeZone($spec['timezone'] ?? 'Europe/Amsterdam');
	$today = new DateTimeImmutable('today', $zone);
	$caldav = \OCP\Server::get(CalDavBackend::class);

	foreach ($spec['events'] ?? [] as $uid => $events) {
		$principal = "principals/users/$uid";
		$ids = [];
		foreach ($events as $n => $event) {
			$uri = (string)($event['calendar'] ?? 'personal');
			if (isset($ids[$uri]) === false) {
				$ids[$uri] = calendarOf($caldav, $principal, $uri, $uri === 'personal'
					? (string)($spec['calendarName'] ?? 'Personal')
					: (string)($spec['calendars'][$uri] ?? $uri));
			}
			$day = $today->modify(sprintf('%+d days', (int)$event['day']));
			$vcalendar = new VCalendar(['PRODID' => '-//Conduction//workspace-demo//EN']);
			$vevent = $vcalendar->add('VEVENT', [
				'UID' => UID_PREFIX . "$uid-$n",
				'SUMMARY' => $event['title'],
				'DTSTART' => $day->modify($event['start']),
				'DTEND' => $day->modify($event['end']),
			]);
			foreach (['location' => 'LOCATION', 'description' => 'DESCRIPTION'] as $key => $property) {
				if (($event[$key] ?? '') !== '') {
					$vevent->add($property, $event[$key]);
				}
			}
			$vevent->add(BAKED, $today->format('Y-m-d'));
			$caldav->createCalendarObject($ids[$uri], UID_PREFIX . "$uid-$n.ics", $vcalendar->serialize());
		}
		echo count($events) . " events in the calendars of $uid.\n";
	}

	foreach ($spec['todos'] ?? [] as $uid => $todos) {
		$principal = "principals/users/$uid";
		$ids = [];
		foreach ($todos as $n => $todo) {
			$uri = (string)($todo['calendar'] ?? 'taken');
			if (isset($ids[$uri]) === false) {
				$ids[$uri] = calendarOf($caldav, $principal, $uri, (string)($spec['calendars'][$uri] ?? $uri), 'VTODO');
			}
			$day = $today->modify(sprintf('%+d days', (int)$todo['day']));
			$due = $day->modify((string)($todo['time'] ?? '17:00'));
			$status = (string)($todo['status'] ?? 'NEEDS-ACTION');
			$vcalendar = new VCalendar(['PRODID' => '-//Conduction//workspace-demo//EN']);
			$vtodo = $vcalendar->add('VTODO', [
				'UID' => UID_PREFIX . "$uid-todo-$n",
				'SUMMARY' => $todo['title'],
				'DUE' => $due,
				'STATUS' => $status,
			]);
			if ($status === 'COMPLETED') {
				$vtodo->add('PERCENT-COMPLETE', '100');
				$vtodo->add('COMPLETED', $due->modify('-1 day')->setTimezone(new DateTimeZone('UTC')));
			} elseif ($status === 'IN-PROCESS') {
				$vtodo->add('PERCENT-COMPLETE', '40');
			}
			if (($todo['description'] ?? '') !== '') {
				$vtodo->add('DESCRIPTION', $todo['description']);
			}
			$vtodo->add(BAKED, $today->format('Y-m-d'));
			$caldav->createCalendarObject($ids[$uri], UID_PREFIX . "$uid-todo-$n.ics", $vcalendar->serialize());
		}
		echo count($todos) . " to-dos in the calendars of $uid.\n";
	}

	// The weather widget reads the viewer's location from the weather_status app.
	if (isset($spec['weather'])) {
		$config = \OCP\Server::get(\OCP\Config\IUserConfig::class);
		$weather = $spec['weather'];
		foreach (array_keys(people()) as $uid) {
			$config->setValueInt($uid, 'weather_status', 'mode', 2);
			$config->setValueString($uid, 'weather_status', 'address', (string)$weather['address']);
			$config->setValueFloat($uid, 'weather_status', 'lat', (float)$weather['lat']);
			$config->setValueFloat($uid, 'weather_status', 'lon', (float)$weather['lon']);
			$config->setValueFloat($uid, 'weather_status', 'altitude', (float)($weather['altitude'] ?? 0));
		}
		echo "Weather location {$weather['address']} for every user.\n";
	}
}

/** Moves the demo's events and to-dos by the days between the snapshot and today. */
function moveEvents(): void {
	$db = \OCP\Server::get(\OCP\IDBConnection::class);
	$caldav = \OCP\Server::get(CalDavBackend::class);
	$query = $db->getQueryBuilder();
	$rows = $query->select('calendarid', 'uri')->from('calendarobjects')
		->where($query->expr()->like('uid', $query->createNamedParameter(UID_PREFIX . '%')))
		->executeQuery()->fetchAll();
	$moved = 0;
	$days = 0;
	foreach ($rows as $row) {
		$object = $caldav->getCalendarObject($row['calendarid'], $row['uri']);
		if ($object === null) {
			continue;
		}
		$vcalendar = Reader::read($object['calendardata']);
		$item = $vcalendar->VEVENT ?? $vcalendar->VTODO;
		if ($item === null) {
			continue;
		}
		$properties = isset($item->DTSTART) ? ['DTSTART', 'DTEND'] : ['DUE'];
		$zone = $item->{$properties[0]}->getDateTime()->getTimezone();
		$baked = new DateTimeImmutable((string)$item->{BAKED}, $zone);
		$today = new DateTimeImmutable('today', $zone);
		$days = (int)$baked->diff($today)->format('%r%a');
		if ($days === 0) {
			continue;
		}
		foreach (array_merge($properties, isset($item->COMPLETED) ? ['COMPLETED'] : []) as $property) {
			$item->$property->setDateTime($item->$property->getDateTime()->modify("$days days"));
		}
		$item->{BAKED} = $today->format('Y-m-d');
		$caldav->updateCalendarObject($row['calendarid'], $row['uri'], $vcalendar->serialize());
		$moved++;
	}
	if ($moved > 0) {
		echo "$moved calendar items moved $days days.\n";
	}
}

/**
 * A Mail account on the demo's GreenMail for every person, at their own
 * address. Done at the first start, not in the snapshot: Mail encrypts the
 * password with the instance secret, which is new in every container.
 */
/**
 * The address a person's mailbox has on the mail server. On the shared
 * GreenMail (base/shared) every demo has its own mail domain, given as
 * MAIL_DOMAINS ("<from>=<to> ...", from demos/<demo>/mail-domains); the
 * person's own address stays in their profile.
 */
function mailboxAddress(string $address): string {
	$at = strrpos($address, '@');
	if ($at === false) {
		return $address;
	}
	$domain = strtolower(substr($address, $at + 1));
	foreach (preg_split('/\s+/', trim((string)getenv('MAIL_DOMAINS'))) ?: [] as $pair) {
		[$from, $to] = array_pad(explode('=', $pair, 2), 2, '');
		if ($to !== '' && strtolower($from) === $domain) {
			return substr($address, 0, $at) . '@' . $to;
		}
	}
	return $address;
}

function createMailAccounts(string $host): void {
	if (\OCP\Server::get(\OCP\App\IAppManager::class)->isEnabledForAnyone('mail') === false) {
		return;
	}
	$accounts = \OCP\Server::get(\OCA\Mail\Service\AccountService::class);
	$crypto = \OCP\Server::get(\OCP\Security\ICrypto::class);
	$password = (string)(getenv('MAIL_PASSWORD') ?: 'demo');
	$created = 0;
	foreach (people() as $uid => $user) {
		$address = mailboxAddress((string)$user->getEMailAddress());
		if ($accounts->findByUserIdAndAddress($uid, $address) !== []) {
			continue;
		}
		$account = new \OCA\Mail\Db\MailAccount();
		$account->setUserId($uid);
		$account->setName($user->getDisplayName());
		$account->setEmail($address);
		$account->setAuthMethod('password');
		$account->setInboundHost($host);
		$account->setInboundPort(3143);
		$account->setInboundSslMode('none');
		$account->setInboundUser($address);
		$account->setInboundPassword($crypto->encrypt($password));
		$account->setOutboundHost($host);
		$account->setOutboundPort(3025);
		$account->setOutboundSslMode('none');
		$account->setOutboundUser($address);
		$account->setOutboundPassword($crypto->encrypt($password));
		$account->setClassificationEnabled(false);
		$accounts->save($account);
		$created++;
	}
	echo "$created Mail accounts on $host.\n";
}

/** Fetches every account's mail once GreenMail answers, so the widgets show it. */
function syncMail(string $host): void {
	if (\OCP\Server::get(\OCP\App\IAppManager::class)->isEnabledForAnyone('mail') === false) {
		return;
	}
	for ($try = 0; @fsockopen($host, 3143, $errno, $error, 2) === false; $try++) {
		if ($try >= 180) {
			fwrite(STDERR, "The mail server $host did not answer; Mail fetches the mail on its own later.\n");
			return;
		}
		sleep(1);
	}
	$accounts = \OCP\Server::get(\OCA\Mail\Db\MailAccountMapper::class);
	$mailboxSync = \OCP\Server::get(\OCA\Mail\IMAP\MailboxSync::class);
	$sync = \OCP\Server::get(\OCA\Mail\Service\Sync\ImapToDbSynchronizer::class);
	$logger = new \Psr\Log\NullLogger();
	$synced = 0;
	foreach ($accounts->getAllAccounts() as $mailAccount) {
		$account = new \OCA\Mail\Account($mailAccount);
		try {
			$mailboxSync->sync($account, $logger, true);
			for ($batch = 0; $batch < 20; $batch++) {
				try {
					$sync->syncAccount($account, $logger, true);
					break;
				} catch (\OCA\Mail\Exception\IncompleteSyncException) {
				}
			}
			$synced++;
		} catch (\Throwable $e) {
			fwrite(STDERR, "Mail of {$mailAccount->getEmail()} not fetched: {$e->getMessage()}\n");
		}
	}
	echo "Mail fetched for $synced accounts.\n";
}

$host = (string)getenv('MAIL_HOST');
switch ($argv[1] ?? '') {
	case 'seed':
		seed($argv[2] ?? '');
		break;
	case 'first-start':
		moveEvents();
		if ($host !== '') {
			createMailAccounts($host);
		}
		break;
	case 'mail-sync':
		if ($host !== '') {
			syncMail($host);
		}
		break;
	default:
		fwrite(STDERR, "usage: workday.php seed <workday.json> | first-start | mail-sync\n");
		exit(2);
}
