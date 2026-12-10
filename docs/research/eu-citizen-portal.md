# A citizen portal for La Frankendesk: European models and a design brief

> Where this led: the La Frankendesk public portal became **Mijn Lindenmark**, built in PortalIQ and drawn on identity.conduction.nl/screens (the `frankendesk-Pt*` boards). Ruben later chose services modelled on what a citizen asks of a ministry of the interior (moving, a passport), with both a fictitious EU wallet and the demo Keycloak account as sign-in, and the My data page in the first round. Those choices replace the suggested services and open points at the end of this report.

Research for Conduction, 2 December 2026. Read only: no repository was changed.

Every claim carries its source. Where a fact comes from a search snippet or a secondary source instead of the primary text, it says so. "Not verified" means we looked and could not confirm it.

Repo activity dates are the `pushed_at` value from the GitHub API, or `last_activity_at` from the openCode GitLab API, read on 2 December 2026.

## Summary and recommendation

**No European body publishes a citizen portal you can install.** The EU sets the rules a portal must follow, not the screens. The Single Digital Gateway Regulation says what a user must get from an online procedure: an automatic acknowledgement of receipt, the outcome delivered electronically, and a notification when the procedure is complete ([Article 6(2)](https://www.legislation.gov.uk/eur/2018/1724/chapter/II)). The European Interoperability Framework asks for "a single point of contact" that hides internal complexity, and for once-only data ([Recommendations 11 and 13](https://ec.europa.eu/isa2/sites/default/files/eif_brochure_final.pdf)). The EUDI Wallet framework adds the strongest user-side transparency model in Europe: a dashboard with a log of every transaction, export, and a way to ask a relying party to delete your data ([ARF v3.0.0, Topic 19](https://github.com/eu-digital-identity-wallet/eudi-doc-architecture-and-reference-framework/blob/main/docs/annexes/annex-2/annex-2.02-high-level-requirements-by-topic.md)).

**France has the best open citizen-side code, but not the best open design system to borrow.** Démarche numérique (formerly Démarches simplifiées) is AGPL-3.0, active today, and its user side has exactly what a portal needs: a list of your files, a status timeline, a message thread per file and a receipt ([repo](https://github.com/demarche-numerique/demarche.numerique.gouv.fr)). service-public.gouv.fr shows the personal space pattern: an activity thread that tracks your procedures and a document briefcase ([Your account on Service-Public](https://www.service-public.gouv.fr/P10016?lang=en)). The French State design system (DSFR) may not be used outside the French administration or outside `.gouv.fr` ([DSFR licence](https://github.com/GouvernementFR/dsfr), [terms, article 14](https://github.com/GouvernementFR/dsfr/blob/main/doc/legal/cgu.md)). La Suite numérique serves civil servants only and has no citizen-facing part ([La Suite](https://lasuite.numerique.gouv.fr/en)).

**The closest open reference for the page set is Dutch.** NL Design System's `mijn-services` repository (EUPL-1.2) holds templates for exactly the pages we need: home, cases overview, case detail, messages overview, message detail, tasks overview and personal data ([repo](https://github.com/nl-design-system/mijn-services)).

**Recommendation.** Model La Frankendesk's portal as a European "single point of contact" in the sense of the EIF, with the user rights of SDGR Article 6 visible on every case. Take the case model and status timeline from Démarche numérique (French first), the personal space shape from service-public.gouv.fr, the page skeleton from NL Design System `mijn-services`, the "who used my data" log from the EUDI dashboard and Estonia's Data Tracker, and "help in person" from France Services. Draw it all in La Suite's design language through the existing `frankendesk` token set (Cunningham violet `#4844AD`, Inter, MIT). Copy no government logo, no Marianne, no Marianne font, no DSFR code and no identity-scheme brand.

## EU concepts

### Single Digital Gateway Regulation (EU) 2018/1724 and Your Europe

- **What it is.** The gateway is a common user interface managed by the Commission and integrated into the Your Europe portal ([Article 2(1), quoted via search snippet of the regulation](https://eur-lex.europa.eu/eli/reg/2018/1724/oj/eng)). EUR-Lex refused automated fetches, so we read the article text from the [legislation.gov.uk copy of the regulation as adopted](https://www.legislation.gov.uk/eur/2018/1724). A consolidated version dated 20 May 2026, amended by Regulation (EU) 2024/3228, exists on EUR-Lex ([ELI](https://eur-lex.europa.eu/eli/reg/2018/1724/2026-05-20/eng), seen as a search result only, not read).
- **What it prescribes for the user's own view.** A procedure counts as fully online when ([Article 6(2)](https://www.legislation.gov.uk/eur/2018/1724/chapter/II)):
  - (a) identification, information, evidence, signature and submission can all be done electronically, "in a user-friendly and structured way";
  - (b) "users are provided with an automatic acknowledgement of receipt, unless the output of the procedure is delivered immediately";
  - (c) the output is delivered electronically;
  - (d) "users are provided with an electronic notification of completion of the procedure".
- **Cross-border users** must be able to read instructions in a widely understood EU language, identify and sign with eIDAS means, submit evidence, receive the outcome electronically and pay online ([Article 13(2)](https://www.legislation.gov.uk/eur/2018/1724/article/13)).
- **Your Europe itself** is an information and routing portal. It sends users to national procedures and to assistance services, and collects anonymous feedback ([Commission SDG page](https://single-market-economy.ec.europa.eu/single-market/single-digital-gateway_en), via search snippet). We found no personal case overview on Your Europe. Not verified on the live site: the fetch failed.

What to take: Article 6(2) gives the case detail page its four non-negotiable elements. Receipt, status, outcome document, completion notice.

### Once-Only Technical System (OOTS)

- OOTS is the government-to-government system under SDGR Article 14. The Commission says it has been live since December 2023 ([About OOTS](https://ec.europa.eu/digital-building-blocks/wikis/display/OOTS/About+OOTS), via search snippet).
- The law requires two user controls: evidence is fetched only "at the explicit request of the user", and the user can "preview the evidence" and "choose whether or not to proceed" ([Article 14(3)(a) and (f)](https://www.legislation.gov.uk/eur/2018/1724/article/14)).
- The user journey has seven steps: authentication, evidence location, evidence request, redirection, preview, evidence response, submission ([OOTS user journey](https://ec.europa.eu/digital-building-blocks/sites/display/OOTS/User+Journey+-+Step+5+Preview)).
- No reference implementation or open-source portal code is linked from these pages. Only technical design documents and API specifications.

What to take: a "Fetch this for me" step inside a form, with a preview screen and a clear "Use this" or "Cancel" choice.

### European Digital Identity Wallet (eIDAS 2.0)

- **Architecture and Reference Framework.** Current release v3.0.0, published 23 July 2026 ([releases](https://github.com/eu-digital-identity-wallet/eudi-doc-architecture-and-reference-framework/releases), [site](https://eudi.dev/latest/)). Licence CC BY 4.0 ([LICENSE](https://github.com/eu-digital-identity-wallet/eudi-doc-architecture-and-reference-framework)).
- **The dashboard requirements** (Annex 2, Topic 19, "Dashboard logs for transparency") ([source](https://github.com/eu-digital-identity-wallet/eudi-doc-architecture-and-reference-framework/blob/main/docs/annexes/annex-2/annex-2.02-high-level-requirements-by-topic.md)):
  - DASH_01: "a user-friendly dashboard functionality";
  - DASH_02: log all transactions, including ones that did not complete;
  - DASH_03: show "an overview of all transactions in the log", per transaction the date, the relying party's name and country, what was asked and what was shared;
  - the log never holds the values of the attributes shared;
  - the user can delete log entries, after a warning about the consequences for their data protection rights;
  - the user can export the log to a file.
- **Related specifications:** TS7, a common interface for data deletion requests to relying parties; TS8, reporting a relying party to a data protection authority; TS10, data portability and export ([ARF index](https://eudi.dev/latest/)). Topic I covers one person representing another ([discussion topics](https://github.com/eu-digital-identity-wallet/eudi-doc-architecture-and-reference-framework/tree/main/docs/discussion-topics)).
- **Reference implementations:** the Android wallet app is EUPL-1.2 ([repo](https://github.com/eu-digital-identity-wallet/eudi-app-android-wallet-ui)), the web verifier Apache-2.0 ([repo](https://github.com/eu-digital-identity-wallet/eudi-web-verifier)). Both active in the last week.

What to take: a "My data" page that lists who asked for which data and when, with export and "ask them to delete it". The wallet itself is a separate app, so the portal shows the sign-in step, not a wallet.

### Interoperable Europe, Joinup and the EIF

- **European Interoperability Framework (2017).** Under user-centricity: "A single point of contact should be made available to users, to hide internal administrative complexity", users' feedback should be collected and used, and data provided once only. Recommendation 10: multiple channels. Recommendation 11: a single point of contact. Recommendation 13: ask "once-only and relevant-only information" ([EIF brochure, p. 15 to 16](https://ec.europa.eu/isa2/sites/default/files/eif_brochure_final.pdf)). The 2010 EIF already listed "a single contact point" among citizens' expectations ([EIF 2010, section 2.3](https://interoperable-europe.ec.europa.eu/sites/default/files/custom-page/attachment/2021-11/EIF%20v2.pdf)).
- **Interoperable Europe Portal** replaced Joinup as the EU's entry point for interoperability solutions ([announcement](https://interoperable-europe.ec.europa.eu/interoperable-europe/news/joinup-becoming-interoperable-europe-portal)). It hosts EIRA, the European Interoperability Reference Architecture, and the eGovERA reference architectures ([Interoperability Architecture collection](https://interoperable-europe.ec.europa.eu/collection/interoperability-architecture-solutions/welcome)).
- **A citizen-portal reference architecture on Joinup: not found.** EIRA models building blocks, not screens. The EU OSS catalogue there does list Germany's KERN UX standard ([entry](https://interoperable-europe.ec.europa.eu/eu-oss-catalogue/solutions/kern-ux-standard)).

### How the EU measures portals

The eGovernment Benchmark scores "transparency of service delivery, design and personal data" and, since 2025, includes SDG indicators ([Commission study page](https://digital-strategy.ec.europa.eu/en/library/digital-decade-2025-egovernment-benchmark-2025)). The 2026 report puts that transparency indicator at 69.6, almost unchanged on 2024 ([Capgemini report 2026](https://www.capgemini.com/wp-content/uploads/2026/06/eGovernment-Benchmark-Report-2026_Capgemini.pdf), via search snippet). In other words: showing people where their case stands and what is done with their data is the weakest part of European portals. That is the part La Frankendesk should do well.

## France

### service-public.gouv.fr: the personal space

- The site moved to `service-public.gouv.fr`. Its account offers ([Your account on Service-Public](https://www.service-public.gouv.fr/P10016?lang=en)):
  - an activity thread: "A chronological activity thread allows the tracking of the online procedures carried out from service-public.fr";
  - a personal briefcase for administrative documents, which also receives documents issued after online procedures (4 MB per file, 235 MB in all);
  - "My personal information": contact details, family situation, address. Identity data that came from FranceConnect cannot be edited there;
  - sign-in with FranceConnect.
- Unfinished procedures are resumed from "Mon activité" with "Compléter" (quoted from a government help page found via search; not verified on the live site).
- Not verified: notifications and reminders. The page does not describe them.

What to take: the two-pillar structure, "what I am doing" (activity) and "what I hold" (documents), plus a profile where data from the identity provider is shown as locked.

### FranceConnect

- France's OpenID Connect federation for citizens. Repo [france-connect/sources](https://github.com/france-connect/sources): AGPL-3.0-or-later by default, the `front/` directory MIT ([LICENSING](https://github.com/france-connect/sources/blob/main/LICENSE.md)). Last push 27 November 2026. Includes an eIDAS bridge to the French eIDAS node.
- The FranceConnect button comes with integration rules: it must link to franceconnect.gouv.fr, and FranceConnect and FranceConnect+ buttons must be distinguishable ([partner guidelines 2023](https://partenaires.franceconnect.gouv.fr/files/guidelines-2023-07.pdf), via search snippet).

What to take: the idea of one "sign in with your national identity" button with a "what is this?" link beside it. Do not draw the FranceConnect button, name or logo.

### Démarche numérique (formerly Démarches simplifiées)

- Repo [demarche-numerique/demarche.numerique.gouv.fr](https://github.com/demarche-numerique/demarche.numerique.gouv.fr), AGPL-3.0, pushed 2 December 2026. Ruby on Rails, DSFR front end. The DSFR and State brand assets are excluded from the AGPL ([README](https://github.com/demarche-numerique/demarche.numerique.gouv.fr)).
- **Case states** ([`app/models/dossier.rb`](https://github.com/demarche-numerique/demarche.numerique.gouv.fr/blob/main/app/models/dossier.rb)): `brouillon` (draft), `en_construction` (submitted, still editable), `en_instruction` (in review), then `accepte`, `refuse` or `sans_suite` (closed without decision).
- **User-side views** ([`app/views/users/dossiers`](https://github.com/demarche-numerique/demarche.numerique.gouv.fr/tree/main/app/views/users/dossiers)): a file list with cards, a per-file message thread (`messagerie`), a receipt (`attestation_depot`), a notice when the agency asks for a correction (`_pending_correction_notice`), an expiry banner, a trash for deleted files, and transfer of a file to another person.
- **Status timeline** ([`show/_status_overview.html.erb`](https://github.com/demarche-numerique/demarche.numerique.gouv.fr/blob/main/app/views/users/dossiers/show/_status_overview.html.erb)): an ordered list of steps (Draft, Submitted, In review, Completed) with `aria-current` on the current step, then a plain explanation of the current state. A warning notice appears when the agency is waiting for the user's answer, with a link to the messages.

What to take: the four-step status model, the "we need something from you" state as a flag on a step rather than a step of its own, one message thread per case, the receipt as a downloadable document, and the accessible ordered list for the timeline. This is the most reusable French pattern set. The code is AGPL and Rails, so we reuse the model and the patterns, not the code.

### Système de Design de l'État (DSFR)

- Repo [GouvernementFR/dsfr](https://github.com/GouvernementFR/dsfr), latest release v1.15.4 (12 October 2026), last push 25 November 2026.
- **Licence:** code under Etalab 2.0, but use is governed by terms of use. Quote from the licence: the DSFR "ne doit pas être utilisé par des entités extérieures à l'administration, et limite sa réplicabilité en dehors d'un nom de domaine en .gouv.fr" ([LICENSE](https://github.com/GouvernementFR/dsfr)).
- **Terms of use** ([cgu.md](https://github.com/GouvernementFR/dsfr/blob/main/doc/legal/cgu.md)): article 14, the resources are only for sites on `.gouv.fr` or mobile apps, and the DSFR "Fondamentaux" may not be modified. Article 20, the Marianne Institution and Marianne Expression typefaces fall under separate terms ([typography](https://www.info.gouv.fr/marque-de-letat/la-typographie)).
- **The Marianne emblem** may not be used to create new graphic elements or logos ([brand architecture](https://www.info.gouv.fr/marque-de-letat/l-architecture-de-marque-de-l-etat), via search snippet). A French parliamentary answer notes that misuse of the State's Marianne can fall under criminal law on State seals ([QE 50737](https://questions.assemblee-nationale.fr/dyn/14/questions/QANR5L14QE50737.pdf), via search snippet; not read in full).

What to take: nothing as code or as look. We may study the DSFR documentation for interaction ideas that are common practice anyway (stepper, notice, tag, card), and draw them in our own language.

### La Suite numérique

- **No citizen-facing part.** Access is reserved for State civil servants and their invited partners, through ProConnect. Products: Tchap, Visio, FranceTransfert, Messagerie, Fichiers, Docs, Grist ([La Suite](https://lasuite.numerique.gouv.fr/en)). Organisations that are not eligible may run their own instance.
- **Design system.** The `suitenumerique/ui-kit` repo is now "the canonical home of the La Suite numérique design system" and absorbed Cunningham. Packages `@gouvfr-lasuite/ui-components` and `@gouvfr-lasuite/ui-tokens`. MIT, pushed 2 December 2026 ([repo](https://github.com/suitenumerique/ui-kit), [Storybook](https://suitenumerique.github.io/ui-kit/)). The old [cunningham](https://github.com/suitenumerique/cunningham) repo is MIT too.
- **Trap:** the MIT ui-kit repo ships the Marianne font files (`packages/ui-components/src/assets/fonts/Marianne/`). MIT on the repo does not free the font. Marianne stays under the State's typography terms. La Frankendesk's `frankendesk` token set already avoids this: it uses Cunningham violet `#4844AD` "set in self-hosted Inter" and carries no government logo (`token-sets.json` in thematiq).
- `suitenumerique/integration` holds the shared La Suite UI pieces such as the app switcher ([repo](https://github.com/suitenumerique/integration)). The GitHub API reports no licence for it. Treat it as not reusable until checked.

What to take: the visual language only (colour, type scale, radius, spacing, quiet chrome, generous white space). La Suite gives us no citizen patterns.

### API Particulier and "Dites-le-nous une fois"

- API Particulier is a DINUM bundle of APIs that lets administrations fetch a citizen's data (family quotient from CAF and MSA, job-seeker status, school certificates) instead of asking for documents. Access is reserved for administrations and bodies with a public-service mission, through DataPass ([data.gouv.fr](https://www.data.gouv.fr/dataservices/api-particulier)).
- DINUM opened the "Dites-le-nous une fois" desk in December 2019 ([leaflet](https://archive.numerique.gouv.fr/uploads/guichet-dlnuf_plaquette_print.pdf), via search snippet). In 2024 the family quotient was made available to all administrations under that programme ([press release](https://numerique.gouv.fr/uploads/CP_DLNUF_L_ETAT_AUTOMATISE_TRANSMISSION_QUOTIENT_FAMILIAL.pdf), via search snippet).
- Code: the old [betagouv/api-particulier](https://github.com/betagouv/api-particulier) repo is archived (AGPL-3.0, last push 2023). The current front site lives in [etalab/admin_api_entreprise](https://github.com/etalab/admin_api_entreprise) (MIT, described as the API Entreprise site and back office). Whether the API Particulier back end is public: not verified.

What to take: forms that say "We already know this. Check it." with prefilled, locked fields and the source named. Same idea as OOTS.

### France Services

- About 2,800 France Services points give in-person help with online procedures ([Banque des Territoires](https://www.banquedesterritoires.fr/france-services/programme), via search snippet). 99.7 % of people live within twenty minutes of one ([Maire-info, July 2026](https://www.maire-info.com/acces-aux-services-publics-le-telephone-reste-le-canal-privilegie-laccueil-physique-resiste-avec-les-espaces-france-services-article2-31096), via search snippet).

What to take: every page offers a human channel. "Get help: call, write, or visit." This is EIF Recommendation 10 (multiple channels) made visible.

## Germany

### BundID, the central mailbox and the status monitor

- The OZG amendment act (OZGÄndG) entered into force on 24 July 2024 ([federal government](https://www.bundesregierung.de/breg-de/bundesregierung/gesetzesvorhaben/paket-fuer-digitale-verwaltung-2192618), via search snippet; [OZG text](https://www.gesetze-im-internet.de/ozg/BJNR313800017.html)).
- BundID is the federal citizen account. Its central citizen mailbox (Zentrales Bürgerpostfach, ZBP) delivers notices. The IT Planning Council decided in 2022 to build the central mailbox on it ([whitepaper](https://www.it-planungsrat.de/fileadmin/beschluesse/2022/Beschluss2022-04_Zentrales_Buergerpostfach_Whitepaper.pdf), via search snippet).
- **Statusmonitor.** In pilot since August 2024, fully productive since October 2025. Any authority whose online service is connected to BundID and the ZBP can push status updates. Ten states had fully moved to BundID by April 2026, and a connection to the federal EUDI wallet is planned by end of 2026 ([Bundestag hib 325/2026, 22 April 2026](https://www.bundestag.de/presse/hib/kurzmeldungen-1166970)).
- BundID's own feature page could not be read (the fetch returned no content). Not verified in detail.

What to take: status updates belong next to the messages, and authorities push them. The portal does not guess status.

### openDesk

- openDesk is for public administration staff. No citizen-facing part ([openDesk](https://www.opendesk.eu/en)). It is a ZenDiS product commissioned by the federal digital ministry.
- Deployment repo [bmi/opendesk/deployment/opendesk](https://gitlab.opencode.de/bmi/opendesk/deployment/opendesk) on openCode, Apache-2.0, active 2 December 2026.

### KERN UX standard (open portal components)

- KERN is the open UX standard for German administration. Code EUPL-1.2, content CC BY-NC-SA ([EU OSS catalogue](https://interoperable-europe.ec.europa.eu/eu-oss-catalogue/solutions/kern-ux-standard); IT Planning Council slides, via search snippet). The IT Planning Council takes it into its product portfolio on 1 January 2027 ([Hamburg press release](https://www.hamburg.de/politik-und-verwaltung/behoerden/senatskanzlei/aktuelles/pressemeldungen/kern-ux-standard-wird-produkt-des-it-planungsrats-1192526), via search snippet).
- Repos on openCode: [kern-ux/kern-ux-plain](https://gitlab.opencode.de/kern-ux/kern-ux-plain) (HTML and CSS, README badge EUPL 1.2, active 27 November 2026), [kern-ux/kern-react-kit](https://gitlab.opencode.de/kern-ux/kern-react-kit), [kern-ux/pattern-library](https://gitlab.opencode.de/kern-ux/pattern-library). Main typeface Fira Sans.
- Components that matter for a portal ([KERN components](https://www.kern-ux.de/komponenten)): Progress (multi-step progress), Task list (tasks with their status), Summary (check your answers, with edit links), Badge (short status), Notification banner, Description list.
- KERN's form layer builds on KoliBri, EUPL-1.2 ([public-ui/kolibri](https://github.com/public-ui/kolibri), pushed 2 December 2026).

What to take: the task list for multi-part applications and the summary page before submission. Do not copy KERN's documentation text or graphics: the content licence is non-commercial and Conduction is a company.

## Other examples

- **Netherlands, MijnOverheid.** Three functions: Berichtenbox (mailbox), Lopende zaken (progress of running cases) and Persoonlijke gegevens (what registers hold about you) ([privacy statement](https://static.mijn.overheid.nl/v1699543114516/documents/Privacyverklaring-MijnOverheid-v2.4.pdf), via search snippet). Login with DigiD or a recognised European means.
- **Netherlands, NL Design System `mijn-services`.** Templates for a "Mijn Omgeving": home, cases overview, case detail, messages overview, message detail, tasks overview, personal data overview ([repo](https://github.com/nl-design-system/mijn-services), EUPL-1.2, docs CC0, pushed 1 December 2026). Each template documents its patterns and the API it reads (Zaken API). Its NOTICE warns that logos, house styles and some fonts in themes are not free.
- **Netherlands, Open Inwoner.** A municipal portal with a "Mijn" environment for documents and messages, built on Common Ground (Open Zaak). EUPL, pushed 2 December 2026 ([repo](https://github.com/maykinmedia/open-inwoner)). [Open Formulieren](https://github.com/open-formulieren/open-forms) (EUPL) does the forms.
- **Netherlands, MijnBureau.** The Dutch government's research into an open collaboration suite, the programme that inspired La Frankendesk ([MinBZK/mijn-bureau](https://github.com/MinBZK/mijn-bureau), EUPL-1.2; [infra docs](https://minbzk.github.io/mijn-bureau-infra/docs/intro)). Staff-facing, like La Suite and openDesk.
- **Denmark, borger.dk Mit Overblik.** Log in with MitID and see your cases with status, last update, the authority handling it and a step timeline. Letters open in Digital Post. All 98 municipalities supply case data. Someone with a digital power of attorney can see your cases ([Mit Overblik help](https://www.borger.dk/hjaelp-og-vejledning/hvad-har-du-brug-for-hjaelp-til/mit-overblik); [case examples](https://digst.dk/media/lifcsvxj/mitoverblik-cases.pdf), via search snippet).
- **Estonia, eesti.ee.** The Data Tracker shows who looked at your data in state databases. eesti.ee queries each database live and does not store the answer ([RIA Data Tracker](https://ria.ee/en/state-information-system/people-centred-data-exchange/data-tracker)). Proactive services offer you a service before you ask ([RIA](https://ria.ee/en/state-information-system/personal-services/proactive-government-services)). X-Road, the exchange layer, is MIT ([repo](https://github.com/nordic-institute/X-Road)). Coverage is partial: in 2025 the tracker covered 16 databases ([ERR](https://www.err.ee/1609768860/andmejalgija-infot-naeb-vaid-16-andmekogu-kohta0), via search snippet).
- **Austria, oesterreich.gv.at.** "Mein Postkorb" receives official deliveries after a one-time registration with ID Austria, with email and app push notices ([help page](https://www.oesterreich.gv.at/hilfe/Die-elektronische-Zustellung-und-Mein-Postkorb.html), via search snippet).
- **Belgium, My eBox.** One mailbox for documents from hundreds of public bodies, login with eID or itsme. "My eBox is not an archive": documents expire ([socialsecurity.be](https://www.socialsecurity.be/citizen/nl/static/applics/ebox/index.htm), via search snippet). Messages also appear in the MyGov.be app ([MyGov.be](https://www.belgium.be/en/news/2025/mygovbe_your_administration_hand), via search snippet).

## Repos

| Name | URL | Licence | Last activity | What to reuse |
|---|---|---|---|---|
| Démarche numérique | https://github.com/demarche-numerique/demarche.numerique.gouv.fr | AGPL-3.0 (DSFR excluded) | 2026-12-02 | Case states, status timeline markup, per-case messages, receipt, correction-needed notice. Patterns only. |
| FranceConnect sources | https://github.com/france-connect/sources | AGPL-3.0-or-later, `front/` MIT | 2026-11-27 | Sign-in flow ideas. No button, no name. |
| DSFR | https://github.com/GouvernementFR/dsfr | Etalab 2.0, use limited to the administration and `.gouv.fr` | 2026-11-25 | Nothing. Read for ideas only. |
| La Suite ui-kit (incl. Cunningham) | https://github.com/suitenumerique/ui-kit | MIT (Marianne fonts inside are not free) | 2026-12-02 | Tokens and components, already in the `frankendesk` token set. Leave Marianne out. |
| Cunningham (legacy) | https://github.com/suitenumerique/cunningham | MIT | 2026-12-02 | Token source for violet `#4844AD`. |
| La Suite integration | https://github.com/suitenumerique/integration | No licence reported | 2026-11-23 | Nothing until the licence is clear. Agent-side app switcher only. |
| API Particulier (archived) | https://github.com/betagouv/api-particulier | AGPL-3.0 | 2023-02-14 (archived) | The prefill concept. |
| EUDI ARF | https://github.com/eu-digital-identity-wallet/eudi-doc-architecture-and-reference-framework | CC BY 4.0 | 2026-12-01 | Dashboard, transaction log, delete and report requirements as the "My data" page spec. |
| EUDI Android wallet | https://github.com/eu-digital-identity-wallet/eudi-app-android-wallet-ui | EUPL-1.2 | 2026-11-27 | Look at the dashboard screens. Do not copy the EU trust mark. |
| EUDI web verifier | https://github.com/eu-digital-identity-wallet/eudi-web-verifier | Apache-2.0 | 2026-11-27 | The "share these attributes" consent screen. |
| NL Design System mijn-services | https://github.com/nl-design-system/mijn-services | EUPL-1.2, docs CC0 | 2026-12-01 | The page set and its patterns. Closest match. |
| NL DS candidate | https://github.com/nl-design-system/candidate | EUPL-1.2 | 2026-12-02 | Component semantics. |
| Open Inwoner | https://github.com/maykinmedia/open-inwoner | EUPL | 2026-12-02 | Portal plus "Mijn" environment, cases from Open Zaak. |
| Open Formulieren | https://github.com/open-formulieren/open-forms | EUPL | 2026-12-02 | Multi-step forms with prefill and summary. |
| MijnBureau | https://github.com/MinBZK/mijn-bureau | EUPL-1.2 | 2026-12-01 | Context only. Staff-facing. |
| KERN UX plain | https://gitlab.opencode.de/kern-ux/kern-ux-plain | EUPL-1.2 (code); content CC BY-NC-SA | 2026-11-27 | Task list, progress, summary, badge patterns. |
| KoliBri | https://github.com/public-ui/kolibri | EUPL-1.2 | 2026-12-02 | Accessible form semantics. |
| openDesk deployment | https://gitlab.opencode.de/bmi/opendesk/deployment/opendesk | Apache-2.0 | 2026-12-02 | Context only. Staff-facing. |
| X-Road | https://github.com/nordic-institute/X-Road | MIT | 2026-12-02 | Context for the data log concept. |

## Design brief: the La Frankendesk public portal

### Who and what

The Joint Office for Shared Workplaces is a fictitious European public body. Its portal is the single front door for the people and organisations it serves. The portal is built with PortalIQ and drawn on Conduction's screens site.

Suggested demo services, all invented: request a desk or meeting room in a shared workplace, apply for a shared-workplace grant, ask for access to the Office's documents, report a problem with a workplace, register for an event. Note that dossiq's current demo data describes a Dutch municipality. The portal needs its own case types and example cases for the Office.

### The concept to follow

1. **One point of contact** (EIF Recommendation 11). The visitor never needs to know which unit handles their case.
2. **Four promises on every case** (SDGR Article 6(2)): receipt, status, outcome document, completion notice.
3. **Ask once** (EIF Recommendation 13, OOTS, API Particulier). Prefilled, locked fields with the source named, and a preview before data is fetched.
4. **See who used my data** (EUDI ARF Topic 19, Estonia Data Tracker).
5. **Always a human channel** (EIF Recommendation 10, France Services).

### The page set

**1. Landing page (public, signed out)**
- Hero with one search field: "What do you need?" Below it, the five or six most used services as cards.
- A "Sign in" button with one line under it: "Sign in with your European digital identity or your account." A "What is this?" link explains the options.
- A strip "Your rights online": you get a receipt, you can follow your case, you get the decision online. Plain words from SDGR Article 6.
- Help block: phone, contact form, visiting address with opening hours.
- Footer: about the Office, accessibility statement, privacy, language switch (EN, FR, DE, NL at least: SDGR Article 13 asks for a widely understood EU language).
- Sources: service-public.gouv.fr home, Your Europe search-first entry, France Services.

**2. My overview (signed in)**
- Greeting with the person's name. If they act for someone else or an organisation, a visible switch "Acting for: …" (EUDI Topic I, Mit Overblik power of attorney).
- "Needs your action" first: cases waiting for the user, drafts to finish, documents to sign. This is Démarche numérique's pending-correction state lifted to the top.
- "My cases": the three most recent, each a card with title, case number, status badge, last update date.
- "New messages": count and the latest two.
- "Recent documents": the latest outcome documents and receipts.
- Sources: NL DS `mijn-omgeving-home` (tasks plus cases), service-public.gouv.fr activity thread, MijnOverheid's three pillars.

**3. Case detail with status steps**
- Header: case title, case number, the date submitted, status badge.
- Status steps as an ordered list, four steps: Draft, Submitted, In review, Decided. The current step is marked for screen readers too (`aria-current`). Under the steps, one sentence that says what happens now and what the expected date is.
- If the Office needs something: a warning notice above the steps, "We need something from you", with a button to answer. This is a flag on the step, not a fifth step.
- Timeline of events, newest first: received, assigned, document added, message sent, decided.
- Tabs or sections: Messages (the thread for this case), Documents (receipt, what you sent, the decision), Details (the answers you gave, read only).
- Actions: send a message, add a document, withdraw the request.
- Sources: Démarche numérique `_status_overview` and `messagerie`, Mit Overblik timeline, BundID Statusmonitor, NL DS `mijn-omgeving-zaakdetail`. PortalIQ already specifies `case-timeline`, `portal-my-cases`, `citizen-case-documents`, `withdrawing-your-own-case` and `portal-inbox-reply` in its OpenSpec.

**4. Start a service**
- Catalogue: search plus cards grouped by topic. Each service card says who it is for, how long it takes and what you need.
- Service page: before you start (what you need, how long, cost if any, how long the Office takes), then "Start".
- Form: a task list for longer applications (KERN Task list), one question per page for short ones. Prefilled fields marked "From your account" and locked. An optional "Fetch this for me" step with a preview and a choice to use it or not (OOTS Article 14(3)).
- Save as draft at any step.
- Check your answers page (KERN Summary) with edit links.
- Confirmation page with case number, the receipt to download, and "What happens next".
- Sources: Démarche numérique `brouillon` and `attestation_depot`, KERN Task list and Summary, Open Formulieren. PortalIQ: `portal-intake-form`, `site-forms`.

**5. Messages**
- Inbox list: sender (a team of the Office, never a person's private address), subject, linked case, date, read state.
- Message detail: the text, attachments, the linked case, a reply box.
- Filter by case and by unread.
- Notification settings: email or app, per type (PortalIQ `portal-notifications-and-preferences`).
- Sources: NL DS `mijn-omgeving-berichten-overzicht` and `berichtdetail`, BundID central mailbox, Austria's Mein Postkorb, Belgium's My eBox.

**6. Documents**
- Two groups: "From the Office" (receipts, decisions, certificates) and "From you" (what you uploaded).
- Each document shows type, date, linked case and, where relevant, an expiry date. Belgium's eBox expiry warning is a good model.
- Upload to your own briefcase, download, and use a stored document in a new application.
- Sources: service-public.gouv.fr briefcase, Démarche numérique receipts.

**Extra page worth drawing: My data**
- "What we know about you": profile data, locked fields marked with their source.
- "Who used your data": a log with date, who, what and why, never the values themselves.
- Actions: export as a file, ask to correct, ask to delete.
- Sources: EUDI ARF DASH requirements, TS7 and TS10, Estonia Data Tracker, MijnOverheid Persoonlijke gegevens. PortalIQ: `portal-own-data-pdf-export`, `portal-profile`.

### What must not be copied

- **No Marianne emblem and no "bloc marque".** Not even a lookalike. French law protects it.
- **No Marianne typeface.** It ships inside the MIT `ui-kit` repo, but it stays under the State's typography terms. Use Inter, as the `frankendesk` token set does.
- **No DSFR code, CSS or its Fondamentaux** (the French State header, footer, colours bleu France and rouge Marianne). Terms of use limit it to the administration and `.gouv.fr`.
- **No identity brands:** no FranceConnect, FranceConnect+, ProConnect, BundID, DigiD, MitID, itsme, ID Austria or EU Login buttons or names. Draw a neutral "Sign in with your European digital identity".
- **No EUDI Wallet trust mark** (ARF technical specification TS1).
- **No EU emblem as the Office's logo.** The European flag has its own usage rules. Not checked in this research, so check before using it anywhere.
- **No organisation themes from NL Design System** (Utrecht, Amsterdam and others). The `mijn-services` NOTICE says logos, house styles and some fonts are not free. Take the patterns, not the theme.
- **No KERN documentation text or images.** The content licence is CC BY-NC-SA. Its code (EUPL) is fine to read.
- **No real case data and no real person's name** in examples.

### How La Suite's design language fits

- La Suite is a workplace for civil servants. It has no citizen product, so the portal borrows its look, not its screens.
- Use the `frankendesk` token set: Cunningham violet `#4844AD` as the primary colour, Inter, La Suite's radii and spacing, plain white surfaces, thin borders, little chrome. The token set already has "a layer for public portals" with footer, hero, cards and spacing.
- Keep the public portal calmer than the workplace. No app switcher ("gaufre"), no left sidebar for signed-out visitors. A simple top bar with the La Frankendesk logo, the Office name, language switch and sign-in.
- Status colours must not rely on colour alone. Every badge carries a word: Draft, Submitted, In review, Action needed, Decided. Meet WCAG 2.2 AA, as the rest of the fleet does.
- The staff side (dossiq in the same Frankendesk) and the public side show the same case with the same four status words. The resident sees what the case app chooses to publish, nothing more (this matches PortalIQ's `case-timeline` spec).

### Open points for Ruben

- Which login story to show: a fictitious European wallet, the demo Keycloak account, or both.
- Which five services the Office offers. The suggestions above are invented.
- Whether "My data" is in scope for the first round of boards.
