/* The film's seed, as fixtures: the Ministerie van Voorbeeldzaken, its people, the Wdto project, the thread
   and the Deck card, and the rules that write them into the October boards (screens-src/zuiddrecht/Ml*,
   Wp*, Op*, Tb*), which are drawn for the Northwind company. The boards stay as drawn; a board page
   recorded for the film is opened with STORY.look (?ds=rijkshuisstijl&look=rijk, see theme.js and
   screens.css) and then patched with STORY.patch(doc). storyboard.html uses it for its frames and for
   ?board=<Name>; workspace-demo's stage loads the same file.

   A rule is [from, to] (every occurrence inside a text node or attribute), [from, to, 'exact'] (only a
   node whose whole trimmed text is from: initials, a folder name, a type label) or [from, to, 'whole']
   (a node that contains from is replaced whole: a message body, a description). Rules run in order, so
   the longer phrase comes before the name inside it. */
(function () {
	'use strict';

	const STORY = {
		org: 'Ministerie van Voorbeeldzaken',
		domain: 'minvoorbeeldzaken.example',
		look: { ds: 'rijkshuisstijl', look: 'rijk' },
		people: {
			wouter: { name: 'Wouter Dijkstra', first: 'Wouter', initials: 'WD', role: 'Policy officer', user: 'wouter.dijkstra', mail: 'wouter.dijkstra@minvoorbeeldzaken.example' },
			jesse: { name: 'Jesse Kramer', first: 'Jesse', initials: 'JK', role: 'Project lead', user: 'jesse.kramer', mail: 'jesse.kramer@minvoorbeeldzaken.example' },
			lieke: { name: 'Lieke Brouwer', first: 'Lieke', initials: 'LB', role: 'Kamer liaison', user: 'lieke.brouwer', mail: 'lieke.brouwer@minvoorbeeldzaken.example' },
			daan: { name: 'Daan Mulder', first: 'Daan', initials: 'DM', role: 'Legal adviser' },
			hans: { name: 'Hans Koster', first: 'Hans', initials: 'HK', role: 'Head of department' },
			yasmin: { name: 'Yasmin Bouzid', first: 'Yasmin', initials: 'YB', role: 'Policy officer' },
		},
		project: {
			name: 'Implementatie Wdto',
			workPackage: { id: '#58412', type: 'PHASE', subject: 'Implementatieplan Wdto, fase 2', status: 'in progress', assignee: 'jesse', accountable: 'wouter', due: '19 Nov' },
		},
		thread: {
			subject: 'Implementatieplan Wdto, fase 2: deadline Kamer',
			folder: 'Wdto / Kamer',
			from: 'lieke',
			messages: 6,
			last: 'The Kamercommissie has set the debate on the Wdto for 19 November. The implementation plan for phase 2 has to be with the Kamer a week before. Can the deadline in the plan move to 12 November?',
			attachments: [['Implementatieplan-Wdto-fase-2.pdf', '1.8 MB, Lieke, 8 Oct', 'PDF', '#ab0000'], ['Mijlpalen-fase-2.xlsx', '46 KB, Jesse, 9 Oct', 'XLSX', '#538b28']],
			typed: 'Wdto',
		},
		deck: {
			board: 'Implementatie Wdto',
			lists: ['To do', 'Doing', 'Done'],
			card: 'Move the phase 2 deadline to 12 November',
			description: 'Lieke asks whether the phase 2 deadline can move to 12 November, a week before the Wdto debate. Check with Jesse and Hans, then confirm in the thread.',
			due: 'Due 12 Nov',
			cards: {
				todo: [['Move the phase 2 deadline to 12 November', 'WD'], ['Confirm the phase 2 dates with Hans Koster', 'WD']],
				doing: [['Consultation summary, Koepel Digitale Gemeenten', 'DM'], ['Milestone planning phase 2', 'JK']],
				done: [['Implementation plan phase 2 reviewed', 'WD']],
			},
			boards: [['Implementatie Wdto', 'var(--sc-primary, #3669a5)'], ['Woo-verzoeken 2026', '#538b28'], ['Kamervragen', '#ff9d2e']],
			shared: [['Informatie en Parlement', '#7E66C9']],
		},
		moved: { note: 'Implementatie Wdto, Done, by Jesse Kramer today', activity: 'moved the Deck card "Move the phase 2 deadline to 12 November" to Done', when: 'today, 09:12' },
		/* Rules one board needs before the general ones: MlLinkWorkPackage is drawn on another thread (Jana's bug
		   #58231), which becomes the film's thread and its work package. */
		boards: {
			// The card moves the deadline to 12 November, so that is its due date (drawn: Thu 15 Oct).
			MlDeckCardFromMail: [['Thu 15 Oct', 'Thu 12 Nov', 'exact']],
			MlLinkWorkPackage: [
				['#58231', '#58412'],
				['BUG', 'PHASE', 'exact'],
				['Gantt PDF export drops trailing columns', 'Implementatieplan Wdto, fase 2'],
				['Gantt export cuts off the last week', 'Implementatieplan Wdto, fase 2: deadline Kamer'],
				['Priya Ram…', 'Jesse Kramer'],
				['Priya Raman', 'Jesse Kramer'],
				['When we export the Gantt chart to PDF, the plan stops at week 43.', 'Please find the implementation plan for phase 2 attached. The Kamercommissie wants it before the debate on the Wdto.', 'whole'],
				['Thanks Jana. Could you send two screenshots', 'Thanks Lieke. Two remarks on the milestones, see below.', 'whole'],
				['jana.koehler@stadtwerke-kassel.de', 'lieke.brouwer@minvoorbeeldzaken.example'],
				['Jana Köhler, today 04:00', 'Lieke Brouwer, today 06:00'],
				['Today 04:00', 'Today 06:00'],
				['today 04:00', 'today 06:00'],
				['Jana Köhler', 'Lieke Brouwer'],
				['Jana', 'Lieke', 'exact'],
				['JK', 'LB', 'exact'],
			],
		},
	};

	const RULES = [
		// The project and its work packages
		['[Northwind - Feature #58412] Link Nextcloud project folders on rollout', '[Implementatie Wdto - Phase #58412] Implementatieplan Wdto, fase 2'],
		['[Northwind - Bug #58231] Gantt PDF export drops trailing columns', '[Implementatie Wdto - Task #58231] Consultation summary, Koepel Digitale Gemeenten'],
		['Gantt PDF export drops trailing columns', 'Consultation summary, Koepel Digitale Gemeenten'],
		['Gantt export cuts off the last week', 'Consultation summary, Koepel Digitale Gemeenten'],
		['The last week of the plan is', 'The summary of the 41 responses is attached, grouped by theme.', 'whole'],
		['When we export the Gantt chart to PDF, the plan stops at week 43.', 'The summary of the 41 responses to the consultation is attached, grouped by theme.', 'whole'],
		['Thanks Jana. Could you send two screenshots', 'Thanks Yasmin. Could you add the responses of the G4 as a group of their own?', 'whole'],
		['FEATURE #58390 Single sign-on through Keycloak', 'PHASE #58390 Internetconsultatie Wdto, fase 1'],
		['Single sign-on through Keycloak', 'Internetconsultatie Wdto, fase 1'],
		['Folder link breaks on rename', 'Lower regulations: scope of phase 3'],
		['In development', 'In progress'],
		['30 Oct', '19 Nov', 'exact'],
		['Release 16.5 scope', 'Wdto phase 3 scope'],
		['Scope for release 16.5', 'Scope for phase 3'],
		['Agreed, the Gantt fix goes in', 'Agreed, the lower regulations go to phase 3.', 'whole'],
		['version 16.5', 'version 2026-Q4'],
		['BUG', 'TASK', 'exact'],
		['Send OIDC client settings to the ministry', 'Send the milestone planning to Hans Koster'],
		['Prepare demo for Malmo Energi', 'Prepare the Kamerbrief Wdto'],
		['Quote for project lead training Kassel', 'Kamerbrief Wdto, concept'],
		['Northwind rollout Voorbeeldzaken', STORY.project.name],
		['Link Nextcloud project folders on rollout', STORY.project.workPackage.subject],
		['FEATURE', 'PHASE', 'exact'],
		['Feature', 'Phase', 'exact'],
		['FEATURE #58412', 'PHASE #58412'],
		['Feature #58412', 'Phase #58412'],
		['in development', STORY.project.workPackage.status],
		['due 30 Oct', 'due 19 Nov'],
		['30 Oct 2026', '19 Nov 2026'],
		['30 October', '19 November'],
		['Move kick-off to the afternoon', STORY.deck.card],
		['Netzausbau Nord', 'Woo-verzoeken 2026'],
		['OpenProject core', 'Informatie en Parlement'],
		['two things before we link the folders on the Voorbeeldzaken realm', 'two things before the plan goes to the Kamer'],
		['Could you take the Voorbeeldzaken realm export?', 'Could you take the consultation summary?'],
		['Keycloak realm export for Voorbeeldzaken', 'Consultation responses, Koepel Digitale Gemeenten'],
		['cloud.stadtwerke-kassel.de', 'cloud.koepel.example'],
		// The inbox's other conversations
		['Sven Lindqvist', 'Annemiek Vos'],
		['SL', 'AV', 'exact'],
		['Request for a demo, 1,200 users', 'Kamervragen Wdto: draft answers'],
		['We are evaluating OpenProject for all of Malmö Energi', 'The draft answers to the Kamervragen on the Wdto are ready for your check before Friday.', 'whole'],
		['Angebot Schulung Projektleiter, 12 Personen', 'Kamerbrief Wdto: draft for your check'],
		['Könnten Sie uns ein Angebot', 'Attached the draft Kamerbrief. Could you check the passage on phase 2 before Friday?', 'whole'],
		['Hetzner Billing', 'Facilitair Bedrijf'],
		['HB', 'FB', 'exact'],
		['Invoice 2026-10-0193 is available', 'Room booking for the Wdto review'],
		['Your invoice 2026-10-0193 for September is available', 'Room B.2.14 is booked for Thursday 15 October, 14:00 to 15:00.', 'whole'],
		['Waiting for customer', 'Waiting for the Kamer'],
		['Offer', 'Kamervragen', 'exact'],
		['Can the mail archive stay on our own server', 'Can the consultation summary go to the Kamer as an annex'],
		['Please check the two scopes on the second sheet', 'Please check the two open milestones on the second sheet before Thursday, and send the sheet back if a date has to move.', 'whole'],
		// The thread
		['Rollout plan phase 2, Voorbeeldzaken', STORY.thread.subject],
		['Rollout-plan-phase-2.pdf', STORY.thread.attachments[0][0]],
		['1.8 MB, Bas, 8 Oct', STORY.thread.attachments[0][1]],
		['oidc-client-settings.xlsx', STORY.thread.attachments[1][0]],
		['46 KB, Tom, 9 Oct', STORY.thread.attachments[1][1]],
		['gantt-week-44-missing.png', STORY.thread.attachments[0][0]],
		['412 KB, Jana, today', STORY.thread.attachments[0][1]],
		['export-settings.png', STORY.thread.attachments[1][0]],
		['188 KB, Jana, today', STORY.thread.attachments[1][1]],
		['2 attachments', '2 attachments in this conversation', 'exact'],
		['3 messages · Customers / Kassel · not linked', '6 messages · Wdto / Kamer · not linked'],
		['3 messages, later replies are linked too', '6 messages, later replies are linked too'],
		['Customers / Voorbeeldzaken', STORY.thread.folder],
		['Customers / Kassel', 'Wdto / Koepel'],
		['Customers', 'Wdto', 'exact'],
		['Kassel', 'Koepel', 'exact'],
		['Voorbeeldzaken', 'Kamer', 'exact'],
		['Invitation: Rollout review Voorbeeldzaken, phase 2', 'Invitation: Wdto review, phase 2'],
		['Rollout review with Bas and the ministry team.', 'Review of the phase 2 plan with Lieke and Jesse.'],
		['Please find the rollout plan for phase 2 attached. We propose to start with the planning department.', 'Please find the implementation plan for phase 2 attached. The Kamercommissie wants it before the debate on the Wdto.'],
		['When we export the Gantt chart to PDF, the plan stops at week 43. The last week is not on the page.', 'Please find the implementation plan for phase 2 attached. The Kamercommissie wants it before the debate on the Wdto.'],
		['Thanks Bas. Two remarks on the folder structure, see below.', 'Thanks Lieke. Two remarks on the milestones, see below.'],
		['Thanks Jana. Could you send two screenshots, one of the chart and one of the export settings?', 'Thanks Lieke. Two remarks on the milestones, see below.'],
		['Attached the OIDC client settings for the Voorbeeldzaken realm.', 'Attached the milestone planning for phase 2, with an owner and a date for every milestone.', 'whole'],
		['Good. Then we are go for 2 November. One more request from the department head: can the kick-off move to the afternoon?', STORY.thread.last],
		['Folder template is ready, waiting for the Voorbeeldzaken realm.', 'Milestone planning is in, waiting for the Kamer agenda.'],
		['can you confirm the folder naming with the ministry?', 'can you confirm the milestone dates with Hans?'],
		['Hello Olivia,', 'Hi Wouter,'],
		['Hi Olivia,', 'Hi Wouter,'],
		['Kind regards,', 'Best regards,'],
		['exact number', 'same people'],
		// OpenProject: the work package's description and activity
		['When a project goes live for the Ministerie van Voorbeeldzaken, every work package needs a folder in Nextcloud', 'Phase 2 of the implementation plan for the Wet digitale toegang overheid (Wdto): the milestones, their owners and the dates the Kamer asked for. The plan goes to the Kamercommissie before the debate on 19 November.', 'block'],
		['Out of scope: moving the phase 1 folders that Voorbeeldzaken still keeps on their own server.', 'Out of scope: the lower regulations under the Wdto. Those follow in phase 3, after the debate.', 'block'],
		['Scope for 16.5', 'Milestones for phase 2'],
		['Create the folder from the project template when a work package is created', 'Internet consultation closed and summarised'],
		['Share the folder with the members of the project, read and write', 'Legal advice on the lower regulations received'],
		['Keep the link when the folder is renamed in Nextcloud', 'Nota hoofdlijnen signed off by Hans Koster'],
		['Keep the link when the subject of the work package changes', 'Implementation plan to the Kamercommissie'],
		['Show the folder in the Files tab with its file count and size', 'Debate in the Kamer on 19 November'],
		['on track for 30 Oct', 'on track for 19 Nov'],
		['16.5', '2026-Q4', 'exact'],
		['NR', 'IW', 'exact'],
		['Folder rename now keeps the link. Can you check the test folder of the ministry before Thursday?', 'The milestone planning is in. Can you check the dates against the Kamer agenda before Thursday? ', 'whole'],
		// The people: the longer form first, then the first name, then the initials (a node of its own)
		['olivia@northwind-projects.test', STORY.people.wouter.mail],
		['bas.hendriks@minvoorbeeldzaken.example', STORY.people.lieke.mail],
		['jana.koehler@stadtwerke-kassel.de', 'yasmin.bouzid@minvoorbeeldzaken.example'],
		['tom@northwind-projects.test', STORY.people.jesse.mail],
		["Olivia's", "Wouter's"],
		['Olivia Brandt', STORY.people.wouter.name],
		['Olivia', 'Wouter'],
		['Delivery lead', STORY.people.wouter.role],
		['OB', STORY.people.wouter.initials, 'exact'],
		['Jana Köhler', STORY.people.yasmin.name],
		['Jana', STORY.people.yasmin.first, 'exact'],
		['JK', STORY.people.yasmin.initials, 'exact'],
		["Bas's", "Lieke's"],
		['Bas Hendriks', STORY.people.lieke.name],
		['Bas', STORY.people.lieke.first, 'exact'],
		['with Bas', 'with Lieke'],
		['of Bas', 'of Lieke'],
		['BH', STORY.people.lieke.initials, 'exact'],
		['Tom Achterberg', STORY.people.jesse.name],
		['Tom', STORY.people.jesse.first, 'exact'],
		['Integration engineer', STORY.people.jesse.role],
		['TA', STORY.people.jesse.initials, 'exact'],
		['Priya Ram…', STORY.people.daan.name],
		['Priya Raman', STORY.people.daan.name],
		['Priya', STORY.people.daan.first, 'exact'],
		['PR', STORY.people.daan.initials, 'exact'],
		['Stadtwerke Kassel', 'Koepel Digitale Gemeenten'],
		['Northwind', STORY.org],
		['Voorbeeldzaken realm', 'Wdto project'],
	];


	/* The Dutch film's story text (patch(doc, { lang: 'nl' })): the mails, the cards, the work package's
	   description and milestones, the inbox's conversations and the Deck lists, written over the English
	   story text above, after it. The boards' own controls and labels stay as drawn, as the demo's UI in
	   both takes; the captions say the rest. Longer phrases first, as above. */
	const NL = {
		lists: ['Te doen', 'Bezig', 'Gereed'],
		card: 'Deadline fase 2 naar 12 november',
		description: 'Lieke vraagt of de deadline van fase 2 naar 12 november kan, een week voor het debat over de Wdto. Stem af met Jesse en Hans en bevestig het in de thread.',
		due: 'Uiterlijk 12 nov',
		last: 'De Kamercommissie heeft het debat over de Wdto op 19 november gezet. Het implementatieplan voor fase 2 moet een week eerder bij de Kamer liggen. Kan de deadline in het plan naar 12 november?',
	};
	const NL_RULES = [
		// The thread
		[STORY.thread.last, NL.last, 'whole'],
		['Please find the implementation plan for phase 2 attached. The Kamercommissie wants it before the debate on the Wdto.', 'In de bijlage het implementatieplan voor fase 2. De Kamercommissie wil het vóór het debat over de Wdto.', 'whole'],
		['Thanks Lieke. Two remarks on the milestones, see below.', 'Dank je, Lieke. Twee opmerkingen over de mijlpalen, zie hieronder.', 'whole'],
		['Attached the milestone planning for phase 2, with an owner and a date for every milestone.', 'In de bijlage de mijlpalenplanning voor fase 2, met een eigenaar en een datum per mijlpaal.', 'whole'],
		['Milestone planning is in, waiting for the Kamer agenda.', 'De mijlpalenplanning staat erin, ik wacht op de Kameragenda.'],
		['can you confirm the milestone dates with Hans?', 'kun je de data van de mijlpalen met Hans afstemmen?'],
		['two things before the plan goes to the Kamer', 'twee dingen voordat het plan naar de Kamer gaat'],
		['Hi Wouter,', 'Hoi Wouter,'],
		['Best regards,', 'Groet,'],
		// The Deck card and the board's other cards
		[STORY.deck.description, NL.description, 'whole'],
		[STORY.moved.activity, 'heeft de Deck-kaart "' + NL.card + '" naar ' + NL.lists[2] + ' verplaatst'],
		[STORY.deck.card, NL.card],
		['Confirm the phase 2 dates with Hans Koster', 'Data fase 2 afstemmen met Hans Koster'],
		['Consultation summary, Koepel Digitale Gemeenten', 'Samenvatting consultatie, Koepel Digitale Gemeenten'],
		['Consultation responses, Koepel Digitale Gemeenten', 'Consultatiereacties, Koepel Digitale Gemeenten'],
		['Milestone planning phase 2', 'Mijlpalenplanning fase 2'],
		['Implementation plan phase 2 reviewed', 'Implementatieplan fase 2 beoordeeld'],
		['Send the milestone planning to Hans Koster', 'Mijlpalenplanning naar Hans Koster sturen'],
		['Prepare the Kamerbrief Wdto', 'Kamerbrief Wdto voorbereiden'],
		['Lower regulations: scope of phase 3', 'Lagere regelgeving: scope van fase 3'],
		['Wdto phase 3 scope', 'Scope Wdto fase 3'],
		['Scope for phase 3', 'Scope voor fase 3'],
		['Agreed, the lower regulations go to phase 3.', 'Akkoord, de lagere regelgeving gaat naar fase 3.', 'whole'],
		['Could you take the consultation summary?', 'Pak jij de samenvatting van de consultatie op?'],
		['The summary of the 41 responses to the consultation is attached, grouped by theme.', 'In de bijlage de samenvatting van de 41 reacties op de consultatie, per thema.', 'whole'],
		['The summary of the 41 responses is attached, grouped by theme.', 'In de bijlage de samenvatting van de 41 reacties, per thema.', 'whole'],
		['Thanks Yasmin. Could you add the responses of the G4 as a group of their own?', 'Dank je, Yasmin. Kun je de reacties van de G4 als aparte groep toevoegen?', 'whole'],
		[STORY.deck.board + ', To do', STORY.deck.board + ', ' + NL.lists[0]],
		[STORY.moved.note, 'Implementatie Wdto, Gereed, door Jesse Kramer vandaag'],
		['To do', NL.lists[0], 'exact'],
		['Doing', NL.lists[1], 'exact'],
		['Done', NL.lists[2], 'exact'],
		[STORY.deck.board + ' · To do', STORY.deck.board + ' · ' + NL.lists[0]],
		['Due 12 Nov', NL.due, 'exact'],
		// The inbox's other conversations
		['Kamervragen Wdto: draft answers', 'Kamervragen Wdto: conceptantwoorden'],
		['The draft answers to the Kamervragen on the Wdto are ready for your check before Friday.', 'De conceptantwoorden op de Kamervragen over de Wdto liggen klaar. Kijk je er vóór vrijdag naar?', 'whole'],
		['Kamerbrief Wdto: draft for your check', 'Kamerbrief Wdto: concept om te checken'],
		['Attached the draft Kamerbrief. Could you check the passage on phase 2 before Friday?', 'In de bijlage de concept-Kamerbrief. Kun je de passage over fase 2 vóór vrijdag checken?', 'whole'],
		['Room booking for the Wdto review', 'Zaalreservering voor de Wdto-review'],
		['Room B.2.14 is booked for Thursday 15 October, 14:00 to 15:00.', 'Zaal B.2.14 is gereserveerd op donderdag 15 oktober, 14.00 tot 15.00 uur.', 'whole'],
		['Waiting for the Kamer', 'Wacht op de Kamer'],
		['Can the consultation summary go to the Kamer as an annex', 'Kan de samenvatting van de consultatie als bijlage naar de Kamer'],
		['Please check the two open milestones on the second sheet before Thursday, and send the sheet back if a date has to move.', 'Kijk vóór donderdag naar de twee open mijlpalen op het tweede blad. Stuur het blad terug als een datum moet schuiven.', 'whole'],
		['Invitation: Wdto review, phase 2', 'Uitnodiging: Wdto-review, fase 2'],
		['Review of the phase 2 plan with Lieke and Jesse.', 'Review van het plan voor fase 2 met Lieke en Jesse.'],
		// OpenProject: the work package's description, milestones and activity
		['Phase 2 of the implementation plan for the Wet digitale toegang overheid (Wdto)', 'Fase 2 van het implementatieplan voor de Wet digitale toegang overheid (Wdto): de mijlpalen, hun eigenaren en de data waar de Kamer om vroeg. Het plan gaat vóór het debat op 19 november naar de Kamercommissie.', 'whole'],
		['Out of scope: the lower regulations under the Wdto.', 'Buiten de scope: de lagere regelgeving onder de Wdto. Die volgt in fase 3, na het debat.', 'whole'],
		['Milestones for phase 2', 'Mijlpalen van fase 2'],
		['Internet consultation closed and summarised', 'Internetconsultatie gesloten en samengevat'],
		['Legal advice on the lower regulations received', 'Juridisch advies over de lagere regelgeving ontvangen'],
		['Nota hoofdlijnen signed off by Hans Koster', 'Nota hoofdlijnen getekend door Hans Koster'],
		['Implementation plan to the Kamercommissie', 'Implementatieplan naar de Kamercommissie'],
		['Debate in the Kamer on 19 November', 'Debat in de Kamer op 19 november'],
		['The milestone planning is in. Can you check the dates against the Kamer agenda before Thursday?', 'De mijlpalenplanning staat erin. Leg je de data vóór donderdag naast de Kameragenda?', 'whole'],
	];

	/* The bar of the OpenProject half: Jesse's window, not Wouter's. Applied to the header only. */
	const ACTOR_RULES = {
		jesse: [
			[STORY.people.wouter.mail, STORY.people.jesse.mail],
			["Wouter's", "Jesse's"],
			[STORY.people.wouter.name, STORY.people.jesse.name],
			[STORY.people.wouter.role, STORY.people.jesse.role],
			[STORY.people.wouter.initials, STORY.people.jesse.initials, 'exact'],
		],
	};

	const ATTRS = ['title', 'aria-label', 'alt', 'placeholder'];

	function apply(value, rules, node) {
		let v = value;
		const trimmed = v.trim();
		for (const [from, to, mode] of rules) {
			if (mode === 'exact') { if (trimmed === from) v = v.replace(from, to); }
			else if (mode === 'whole') { if (v.includes(from)) v = to; }
			else if (mode === 'block') {
				// The node's whole element becomes the text: a description paragraph with a link inside it.
				if (v.includes(from) && node && node.parentElement) { node.parentElement.textContent = to; return null; }
			}
			else if (v.includes(from)) v = v.split(from).join(to);
		}
		return v;
	}

	/** Writes the rules into every text node and named attribute under root (a document or an element). */
	function patchText(root, rules = RULES) {
		const doc = root.ownerDocument || root;
		const walker = doc.createTreeWalker(root.body || root, NodeFilter.SHOW_TEXT);
		const nodes = [];
		while (walker.nextNode()) nodes.push(walker.currentNode);
		for (const n of nodes) {
			if (!n.parentNode) continue;
			const v = apply(n.nodeValue, rules, n);
			if (v !== null && v !== n.nodeValue) n.nodeValue = v;
		}
		const scope = root.body || root;
		for (const el of scope.querySelectorAll('*')) {
			for (const a of ATTRS) {
				if (!el.hasAttribute(a)) continue;
				const v = apply(el.getAttribute(a), rules);
				if (v !== el.getAttribute(a)) el.setAttribute(a, v);
			}
		}
		for (const i of scope.querySelectorAll('input')) {
			if (i.value) { const v = apply(i.value, rules); if (v !== i.value) i.value = v; }
		}
	}

	/** The organisation line of the bar, when the page is not on the rijkshuisstijl design system. */
	function org(doc) {
		for (const e of doc.querySelectorAll('[data-sc-org]')) e.textContent = STORY.org;
	}

	/** The two attachments' badges: a PDF and a sheet, in the canon's badge colours. */
	function badges(doc) {
		const b = [...doc.querySelectorAll('span, b, strong')].filter((e) => e.childElementCount === 0 && e.textContent.trim() === 'PNG');
		STORY.thread.attachments.forEach(([, , label, colour], i) => { if (b[i]) { b[i].textContent = label; b[i].style.background = colour; } });
	}

	/** The work package's type colour: a phase is drawn in OpenProject's phase colour, the feature green stays for the feature chips. */
	function typeColour(doc) {
		for (const e of doc.querySelectorAll('span, b, strong')) {
			if (e.childElementCount === 0 && /^(PHASE|Phase)$/.test(e.textContent.trim())) e.style.color = 'var(--sc-primary, #154273)';
		}
	}

	/** The board's state=done, applied to the built OpWorkPackageNextcloud page: the Deck row and the activity line. */
	function done(doc) {
		patchText(doc, [[STORY.deck.board + ', To do', STORY.moved.note]]);
		const head = [...doc.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === 'Latest activity');
		const list = head && head.parentElement.nextElementSibling;
		const row = list && list.firstElementChild;
		if (!row) return;
		const r = row.cloneNode(true);
		patchText(r, [['commented and mentioned you', STORY.moved.activity], ['10 Oct, 16:20', STORY.moved.when]]);
		// The quoted comment under the row: the innermost element that holds it, then its wrappers that hold nothing else.
		let quote = [...r.querySelectorAll('*')].filter((e) => e.textContent.includes('Kamer agenda before Thursday')).pop();
		while (quote && quote.parentElement !== r && quote.parentElement.textContent.trim() === quote.textContent.trim()) quote = quote.parentElement;
		if (quote) quote.remove();
		list.prepend(r);
	}

	/** The board a document shows, from its address (boards/<Name>.html), when the caller does not name it. */
	function boardOf(doc) {
		const m = /\/boards\/([^\/?#.]+)(?:\.html)?$/.exec((doc.location && doc.location.pathname) || '');
		return m ? decodeURIComponent(m[1]) : null;
	}

	/** One string in the Dutch film's words: for drawn frames outside a board (the stage's Deck board). */
	function nl(text) {
		const v = apply(String(text), NL_RULES);
		return v === null ? String(text) : v;
	}

	/** Everything a recorded board page gets: the organisation, the seed's text, the badges, state=done when asked,
	    and lang=nl for the Dutch film's story text. */
	function patch(doc, opts = {}) {
		org(doc);
		const board = opts.board || boardOf(doc);
		if (board && STORY.boards[board]) patchText(doc, STORY.boards[board]);
		patchText(doc);
		badges(doc);
		typeColour(doc);
		for (const i of doc.querySelectorAll('input')) if (i.value === '58231' || i.value === 'rollout') i.value = STORY.thread.typed;
		if (opts.state === 'done') done(doc);
		if (opts.lang === 'nl') patchText(doc, NL_RULES);
		if (opts.actor && ACTOR_RULES[opts.actor]) {
			for (const h of doc.querySelectorAll('header[data-sc-header="app"]')) patchText(h, ACTOR_RULES[opts.actor]);
		}
	}

	/** The URL of a board page in the film's look, relative to preview/screens/boards/. */
	function boardUrl(name, base = '../../screens/boards/') {
		return base + name + '.html?ds=' + STORY.look.ds + '&look=' + STORY.look.look;
	}

	window.OP_CONNECT_STORY = { STORY, RULES, NL, NL_RULES, nl, patch, patchText, org, badges, done, boardUrl };
})();
