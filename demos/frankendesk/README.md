# La Frankendesk

La Frankendesk is one Nextcloud 34 wearing the design language of France's [La Suite numérique](https://lasuite.numerique.gouv.fr/en), with the parts that Germany's [openDesk](https://www.opendesk.eu/en) uses around it. It works for the Joint Office for Shared Workplaces, which does not exist. Read the story behind it in the blog post [La Frankendesk](https://www.conduction.nl/academy/blog/la-frankendesk/).

```bash
./demo up frankendesk
./demo up frankendesk --with office,chat,wiki,projects,docs
```

Open <http://localhost:8700> and log in as `ines` with password `Frankendesk-demo-2026!`.

Mijn Lindenmark, the citizen portal of the Ministerie van Burgerzaken en Binnenland of the Republic of Lindenmark, is at <http://localhost:8700/index.php/apps/portaliq/site?portal=mijn-lindenmark>. Sign in as Noor Lindqvist with one click and follow her move, her daughter's passport and her messages.

## What is in it

| Part | What it does | Where it comes from |
|---|---|---|
| [Nextcloud](https://nextcloud.com) 34 | Files, calendar, contacts, Deck, Tasks, Talk and the workspace itself | openDesk, MijnBureau |
| [thematiq](https://github.com/ConductionNL/thematiq) | Draws La Suite's design language over every Nextcloud page, with the `frankendesk` token set | Conduction |
| [Launchpad](https://github.com/ConductionNL/launchpad) | The start page. Every user lands on their own dashboard. | Conduction |
| [OpenRegister](https://github.com/ConductionNL/openregister) | Registers and objects | Conduction |
| [dossiq](https://github.com/ConductionNL/dossiq) | Case handling: cases, tasks and deadlines | Conduction |
| [pipelinq](https://github.com/ConductionNL/pipelinq) | Customer contact: clients, contacts and leads | Conduction |
| [decidiq](https://github.com/ConductionNL/decidiq) | Decisions and their approval routes | Conduction |
| [PortalIQ](https://github.com/ConductionNL/portaliq) | Mijn Lindenmark, the citizen portal, in Dutch, English, French and German | Conduction |
| [buildiq](https://github.com/ConductionNL/buildiq) | Draws the portal's forms, such as Verhuizing doorgeven | Conduction |
| [Keycloak](https://www.keycloak.org) | Holds the demo users. Nextcloud, Element, XWiki and Docs log in through it. | MijnBureau |

The `frankendesk` token set uses La Suite's colours, type and shapes, with its own layout and the La Frankendesk logo. It carries no government logos.

Five more parts run when you ask for them, each a Compose profile:

| Part | `--with` | Port | What it does | Where it comes from |
|---|---|---|---|---|
| [Euro-Office](https://github.com/Euro-Office) | `office` | 8090 (shared, base/shared) | Opens documents from Files in the browser | Nextcloud and IONOS. openDesk and MijnBureau use Collabora Online in this slot. |
| [OpenProject](https://www.openproject.org) | `projects` | 8703 | Projects, tasks and planning | openDesk |
| [XWiki](https://www.xwiki.org) | `wiki` | 8704 | Knowledge and the handbook | openDesk |
| [Element](https://element.io) and [Synapse](https://github.com/element-hq/synapse) | `chat` | 8705, 8706 | Chat over Matrix | openDesk, MijnBureau |
| [Docs](https://github.com/suitenumerique/docs) | `docs` | 8707 | Writing documents together | La Suite, also in openDesk (as Notes) and MijnBureau |

`--with all` starts all five. The Launchpad tiles link to `/openproject/`, `/xwiki/`, `/element/` and `/docs/` on Nextcloud's own address, and Nextcloud sends those on to the ports above. A tile for a part you did not start leads to a page that does not load. The ports 8703 to 8707 are fixed: `keycloak/realm.json` and `matrix/` name them.

## Log in

Every demo user has the password `Frankendesk-demo-2026!`.

| User | Who |
|---|---|
| `ines` | Inês Carvalho, digital policy unit. She has the most dashboards and lands on Today. |
| `lukas` | Lukas Novák, digital policy unit |
| `aoife` | Aoife Byrne, digital policy unit |
| `matteo` | Matteo Ferrante, digital policy unit |
| `zofia` | Zofia Kowalczyk, sees the management view |
| `anneli` | Anneli Koskinen, team lead, lands on My team |
| `sanna` | Sanna Virtanen, communications, edits the intranet |
| `operator` | Workplace administrator |
| `newcomer` | Elif Aydın, a new colleague on her first visit |

The administrator is `admin` with password `admin`.

| Service | How you log in |
|---|---|
| Nextcloud | **Sign in with your account** (through Keycloak), or user name and password |
| Mijn Lindenmark | The portal's demo sign-in signs Noor Lindqvist in with one click. There is no real European digital identity or wallet behind it. |
| Element | Element sends you to Keycloak straight away. Your Matrix ID is `@ines:frankendesk.example`. |
| XWiki | XWiki sends you to Keycloak. |
| Docs | Docs sends you to Keycloak. |
| OpenProject | User name and password only: single sign-on in OpenProject needs an Enterprise token. The demo gives OpenProject the same users with the same password. |

Inês, Lukas, Aoife and Matteo handle cases in dossiq and see the customers in pipelinq. The cases, clients and leads are the demo data of those apps, which describes a Dutch municipality. Inês's own Today is the office's: her documents (the hot-desking policy draft, the onboarding checklist for Stadt Freiburg, the occupancy figures of November and notes on the desk sensors), four English questions from the organisations the office works for, and three papers for decision on their approval route. `snapshot/start-page.php` writes them, and the files are in `snapshot/documents/`. New accounts start with an empty home, without Nextcloud's sample files. dossiq's navigation follows board Sidebar through its `menu_overlay` setting.

## Another house style

`./demo up frankendesk --style <set>` starts this demo in another thematiq house style; La Frankendesk's people, cases and boards stay. [House styles](../../docs/SETUPS.md#house-styles) lists every set and how it comes up.

## Settings

Copy `demos/frankendesk/.env.example` to `demos/frankendesk/.env`. The settings apply on the first start; change them, then `./demo reset frankendesk`.

| Setting | Default | Meaning |
|---|---|---|
| `PORT` | `8700` | Port of Nextcloud |
| `SHARED_OFFICE_PORT` | `8090` | Port of the shared Euro-Office (base/shared), for all demos |
| `KEYCLOAK_PORT` | `8702` | Port of Keycloak |
| `ADMIN_PASSWORD` | `admin` | Password of the administrator |
| `DEMO_PASSWORD` | empty | Another password for the demo users |
| `DEMO_LANGUAGE` | `en` | Default language: `en` or `nl` |
| `OFFICE_URL` | `http://localhost:8701/` | Address the browser loads the editor from |
| `OFFICE_JWT_SECRET` | a demo value | Secret Nextcloud and Euro-Office share. Change it on a server. |
| `KEYCLOAK_URL` | `http://localhost:8702` | Address the browser reaches Keycloak on |
| `TAG` | `latest` | Version of the images |

## Not included

- **La Suite Messages.** Its mail stack, at version 0.10.0, needs OpenSearch, Postfix and Celery workers next to the application. That is too much for a laptop demo.
- **OpenConext.** The blog puts this federation hub in front of Keycloak. That belongs to a production federation; this demo uses Keycloak alone.
- **A link between Nextcloud and OpenProject.** Zuiddrecht has one; La Frankendesk's OpenProject runs on its own.
- **Collabora Online.** openDesk and MijnBureau edit documents with it. This demo uses Euro-Office in that slot.
- **Stadt Freiburg onboarding.** frankendesk#29 was open when the demos moved here, and is a follow-up.

## Measured against the boards

The boards in [.github/compdiff/frankendesk.tsv](../../.github/compdiff/frankendesk.tsv) are the top bar, the sidebar, the login page, Inês's Today, Anneli's team page, the dossiq case list and a case, the apps menu and a pipelinq organisation. compdiff measures them in Dutch, the language of the boards. See [docs/SETUPS.md](../../docs/SETUPS.md#measuring-against-the-boards).
