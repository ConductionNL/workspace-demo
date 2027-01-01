# Workspace demo

A showcase of what a sovereign workspace can look like when its apps truly work together.

It builds on the idea behind [MijnBureau](https://github.com/MinBZK/mijn-bureau), the Dutch government's programme that combines the German [openDesk](https://www.opendesk.eu/) and the French [La Suite numérique](https://lasuite.numerique.gouv.fr/). It uses parts of both: openDesk's choice of components and La Suite's design language. Then it takes one step further, from a set of apps to one integrated workspace.

## Why integration matters

Most sovereign workplaces are office suites. The apps stand next to each other. Single sign-on takes you from one to the next, and a portal shows a tile per app. Your work stays in separate places, and you copy it from one app to the other.

This demo is here to show what you gain when the apps are integrated instead:

- **Real widgets on the dashboard.** Your start page shows your cases and deadlines from Dossiq, customer questions from Pipelinq, work packages from OpenProject and your calendar. You see the work itself, not a tile that opens an app.
- **Work that moves between apps.** A mail becomes a case or a work item without retyping it: in the movies below a mail turns into a case in Dossiq, with the mail filed on it.
- **One place to start.** One login, one search and one start page for every app, in your own language and your own house style.

**Install without building:** `./demo up officeeu --wait` or `./demo up northwind --wait` pull the published images and start the demo. See the Install section of [Office EU](demos/officeeu/README.md) or [Northwind](demos/northwind/README.md).

**Looking for a login?** Every setup, its accounts and the story it tells is in [use-cases/](use-cases/README.md), one page per brand.

Eleven demo setups on Nextcloud, in one Docker setup, among them a municipality, a ministry, a school, a public body, a business and an office suite workspace. Each one runs on your own machine and its Nextcloud answers within seconds of the start, with users, start pages, cases and customer contacts already filled in.

| Setup | Organisation | Its own house style | Start |
|---|---|---|---|
| Municipality | [Gemeente Zuiddrecht](demos/zuiddrecht/README.md), a municipality that does not exist, linked to OpenProject | `zuiddrecht` | `./demo up municipality` |
| Ministry | Ministerie van Voorbeeldzaken, a ministry that does not exist, with its own people and cases (policy notes, Kamervragen, subsidies) and the parts of openDesk as options: office, chat, wiki, projects and docs. | `rijkshuisstijl` | `./demo up ministry` |
| Education | Zuiddrecht College, a secondary school. | `vaartveld` | `./demo up education` |
| Public body | [KVK](demos/kvk/README.md), a mock-up workplace for the Business Register | `kvk` | `./demo up public-body` |
| Business | Zuidwaard Installatietechniek, an installer of heat pumps and solar panels, with Mijn Zuidwaard for its customers. | `zuidwaard` | `./demo up business` |
| Woo | [Gemeente Zuiddrecht](demos/woo/README.md) with its Woo publications in OpenCatalogi, and PortalIQ to build a public Woo portal on them from an empty page. | `zuiddrecht` | `./demo up woo` |
| Conduction | [Conduction](demos/conduction/README.md)'s own services team with its client boards and tickets, and two client portals, Mijn Conduction and Mijn commonground.nu. Starts in Dutch; build it locally first with `./demo build conduction`. | `conduction-new` | `./demo up conduction` |
| Office suite | [Office EU](demos/officeeu/README.md), Nextcloud with Euro-Office, Mail and Pipelinq for small businesses and single users. | `officeeu` | `./demo up officeeu` |
| Association | [VNG](demos/vng/README.md), the workplace of the VNG Informatiecentrum: advisers answer the questions municipalities ask, in Dossiq, Talk and Files. A workspace only, no public site or portal. Starts in Dutch; build it locally first with `./demo build vng`. | `vng` | `./demo up vng` |
| Film | Northwind, the company of the Nextcloud and OpenProject film (demos/northwind). | `northwind` | `./demo up northwind` |
| Example: [La Frankendesk](demos/frankendesk/README.md) | The ministry in the design language of La Suite numérique | `frankendesk` | `./demo up frankendesk` |
| Example: [Gemeente Baarn and every other house style](#house-style) | Any setup in another organisation's house style. The people, cases and start pages stay the setup's own. | `baarn` | `./demo up municipality --style baarn --confirm` |

Every setup starts in English. KVK's own content, its start page, news, work instructions and Mijn KVK, is written in Dutch and English, so a Dutch user still sees it in Dutch. The old names `zuiddrecht` and `kvk` start the same setups.

> **About the KVK demo.** The KVK house style and logo belong to KVK, the Netherlands Chamber of Commerce. They are used with KVK's permission, for a hackathon. All names, numbers and data in the demo are made up.

| | Login | Start page | Portal | Movie |
|---|---|---|---|---|
| **Municipality**: Zuiddrecht | ![Zuiddrecht login page](docs/screenshots/zuiddrecht-login.png) | ![Pieter's Today page in Zuiddrecht](docs/screenshots/zuiddrecht-start.png) |  | [![The closed case in the Zuiddrecht movie](docs/movies/zuiddrecht-movie.png)](docs/movies/zuiddrecht-movie.mp4)<br>7 minutes, in Dutch: Lars turns the alderman's mail into a case, writes the advice, and the college decides |
| **Example: La Frankendesk**, the ministry in La Suite's design language | ![La Frankendesk login page](docs/screenshots/frankendesk-login.png) | ![Inês's Today page in La Frankendesk](docs/screenshots/frankendesk-start.png) | ![Mijn Lindenmark, the citizen portal](docs/screenshots/frankendesk-portal.png) | [![Inês writes the policy brief in Euro-Office, in the La Frankendesk movie](docs/movies/frankendesk-movie.png)](docs/movies/frankendesk-movie.mp4)<br>6 minutes, in English ([in Dutch](docs/movies/frankendesk-movie.nl.mp4)): Inês puts a note, a task and a Deck card on a mail, writes the policy brief in Euro-Office and sends it along an approval route; Matteo advises and Lukas signs off |
| **Public body**: KVK | ![KVK login page](docs/screenshots/kvk-login.png) | ![Sanne's start page in the KVK demo](docs/screenshots/kvk-start.png) | ![Mijn KVK, the business portal](docs/screenshots/kvk-portal.png) | [![Fenna's overview in Mijn KVK, from the KVK movie](docs/movies/kvk-movie.png)](docs/movies/kvk-movie.mp4)<br>5 minutes, in Dutch: Sanne registers Fenna's bakery from her mail, and Fenna reports the bakery's move in Mijn KVK |
| **Ministry**: Ministerie van Voorbeeldzaken, in its own style (Rijkshuisstijl) | ![The ministry's login page](docs/screenshots/ministry-login.png) | ![Wouter's Today page in the ministry](docs/screenshots/ministry-start.png) | ![MijnOverheid (voorbeeld), the citizen portal](docs/screenshots/ministry-portal.png) | [![Daan gets the task as a browser notification, in the ministry movie](docs/movies/ministry-movie.png)](docs/movies/ministry-movie.mp4)<br>7 minutes, in Dutch ([in English](docs/movies/ministry-movie.en.mp4)): Wouter works from his mailbox: a note, a task and a Deck card from one mail, a new nota from the template, and a decision through Decidiq; Daan gets the task as a browser notification |
| **Example: Gemeente Baarn**, on the municipality | ![Login page in the Baarn house style](docs/screenshots/baarn-login.png) | ![Pieter's Today page in the Baarn house style](docs/screenshots/baarn-start.png) |  | [![The decision movie in the Baarn house style](docs/movies/baarn-movie.png)](docs/movies/baarn-movie.mp4)<br>7 minutes, in Dutch: the Zuiddrecht decision movie in Baarn's house style |
| **Business**: Zuidwaard Installatietechniek | | | ![Mijn Zuidwaard, the customer portal](docs/screenshots/business-portal.png) | |
| **Woo**: Gemeente Zuiddrecht | | | ![The Woo portal, built from an empty page in the Woo movie](docs/screenshots/woo-portal.png) | [![The Woo portal movie](docs/movies/woo-portal-movie.png)](docs/movies/woo-portal-movie.mp4)<br>In Dutch: an editor builds a public Woo portal on OpenCatalogi from an empty page |

thematiq carries about seventy token sets: municipalities such as Baarn, schools, La Suite and the Dutch central government's `rijkshuisstijl`. `--style` puts a demo in any of them; [House styles](docs/SETUPS.md#house-styles) shows how each one comes up. A set that is another organisation's house style needs `--confirm`, and only with that organisation's permission.

> **About the Rijksoverheid house style.** The ministry wears thematiq's `rijkshuisstijl` set, to show what a central government workplace can look like. The Rijksoverheid house style and logo belong to the Dutch central government, which allows their use only for work it commissions. Start the ministry in another style with `--style`, for example `./demo up ministry --style frankendesk`.

> **About the Baarn example.** The screenshots and the movie show thematiq's `baarn` set and the Baarn logo on the Zuiddrecht demo: `./demo up municipality --style baarn --confirm`. The house style and logo of Gemeente Baarn belong to Gemeente Baarn. The people, cases and data are Zuiddrecht's and made up. See [House styles](docs/SETUPS.md#house-styles).

## Quick start

You need [Docker](https://docs.docker.com/get-docker/) with Compose 2.20 or later (for `include`) and Git. On Windows, run the commands in WSL or Git Bash.

```bash
git clone https://github.com/ConductionNL/workspace-demo.git
cd workspace-demo
./demo up municipality
```

Open <http://localhost:8080> and log in as `pieter` with password `Zuiddrecht-demo-2026!`.

The other demos start the same way:

```bash
./demo up frankendesk                                         # http://localhost:8700, ines
./demo up frankendesk --with office,chat,wiki,projects,docs   # La Frankendesk with every part
./demo up public-body                                                 # http://localhost:8750, sanne.verhoeven
./demo up vng                                                         # http://localhost:8830, sanne.willems
```

### Shared office

All demos share ONE Euro-Office document server, in `base/shared` (`./demo infra up|down|status|logs`). `--with office` starts it if it is not running yet. Before this, kvk, ministry, zuiddrecht and frankendesk each ran their own, at about 2 to 4 GB of memory each. Four demos with the office now need one of them, not four. The browser opens it on <http://localhost:8090>. See [base/shared/README.md](base/shared/README.md).

Each demo starts in English and in its own house style. [Language and house style](#language-and-house-style) shows how to change both.

Stop and start over:

```bash
./demo status                 # every demo and its containers
./demo logs municipality        # follow the logs
./demo down municipality        # stop and throw the demo away
./demo reset public-body              # a clean demo again
```

Without the script, `DEMO` picks the demo and Compose profiles pick the parts:

```bash
DEMO=zuiddrecht docker compose up -d
DEMO=frankendesk docker compose --profile chat --profile wiki up -d
```

The images of every demo are public on ghcr.io, as `ghcr.io/conductionnl/workspace-demo-<demo>`, and `./demo up` pulls them. To change a demo, build its images on your machine with `./demo build <demo>` (see [docs/SETUPS.md](docs/SETUPS.md#building-your-own-images)).

Every setup, with its memory, disk and start time, is in [docs/SETUPS.md](docs/SETUPS.md). How the demos are built and why they start fast is in [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md). How the movies are recorded and how to remake one with `./demo movie <name>` is in [docs/MOVIES.md](docs/MOVIES.md).

## Language and house style

You choose two things when you start a demo: its language and its house style. Both have a default, so `./demo up <demo>` needs neither.

| Setting | Option | Default | Takes effect | Change it later |
|---|---|---|---|---|
| Language | `--lang <code>` | `en` (English) | when the demo is created | `./demo reset <demo> --lang <code>`, or per person in Settings |
| House style | `--style <set>` | the demo's own | right after the start | `./demo style <demo> <set>`, in seconds |

### Language

Every demo starts in English. Give `--lang nl` to start it in Dutch:

```bash
./demo up public-body                      # English
./demo reset public-body --lang nl         # the whole demo again, in Dutch
```

The language is set when the demo's containers are made. A running demo keeps its language, so switch with `reset`. That starts the demo clean.

Each person can still switch on their own, under **Settings**, **Personal info**, **Language**. Start pages, widgets, announcements and news follow the language. What stays in one language is in [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md#what-stays-in-one-language).

### House style

A house style is a token set in [thematiq](https://github.com/ConductionNL/thematiq): the colours, typeface, logo, login page and layout. Each demo starts in its own:

| Setup | Its own house style |
|---|---|
| Municipality | `zuiddrecht` |
| Ministry | `rijkshuisstijl` |
| Education | `vaartveld` (Zuiddrecht College) |
| Public body | `kvk` |
| Business | `zuidwaard` |
| Woo | `zuiddrecht` |

The setups and their styles are listed in [setups.tsv](setups.tsv). A setup's own style needs no `--confirm`, also when it is another organisation's house style, such as the ministry's Rijkshuisstijl.

thematiq carries about seventy sets, among them municipalities such as Baarn, schools, La Suite and the Dutch central government. Any demo can wear any of them:

```bash
./demo styles municipality                         # every set, with its id
./demo up municipality --style wilgenboom          # start in a school's house style
./demo style municipality vaartveld                # switch a running demo, in seconds
./demo style municipality zuiddrecht               # back to the demo's own
```

The style changes how the demo looks, not what is in it. The people, cases and start pages stay the demo's own.

Some sets are another organisation's house style, such as `kvk`, `rijkshuisstijl` and `baarn`. thematiq refuses those until you add `--confirm`. Add it only when that organisation allows it. The confirmation lives in the demo's database, so `./demo reset` forgets it.

A few sets leave the logo to the organisation. For those the demo carries the logo itself, in [styles/](styles/README.md), and uploads it with the style.

### Both together

```bash
./demo reset municipality --style baarn --confirm --lang nl
```

This starts Zuiddrecht clean, in Dutch, in the Baarn house style. Every set and how it comes up is in [docs/SETUPS.md](docs/SETUPS.md#house-styles).

Without the script, set `DEMO_LANGUAGE=nl` in `demos/<demo>/.env` for the language, and run `occ thematiq:theme:set <set> --sync-core` in the Nextcloud container for the style.

## Ports and logins

Each demo has its own ports, so they run side by side. Change them in `demos/<demo>/.env`.

| Demo | Address | Service | User | Password |
|---|---|---|---|---|
| Zuiddrecht | <http://localhost:8080> | Nextcloud | `pieter` | `Zuiddrecht-demo-2026!` |
| | <http://localhost:8081> | OpenProject | `pieter` | `Zuiddrecht-demo-2026!` |
| | <http://localhost:8082> | Keycloak | `admin` | `admin` |
| La Frankendesk | <http://localhost:8700> | Nextcloud | `ines` | `Frankendesk-demo-2026!` |
| | <http://localhost:8701> | Euro-Office (`office`) | opened from Nextcloud | |
| | <http://localhost:8702> | Keycloak | `admin` | `admin` |
| | <http://localhost:8703> | OpenProject (`projects`) | `ines` | `Frankendesk-demo-2026!` |
| | <http://localhost:8704/xwiki> | XWiki (`wiki`) | through Keycloak | |
| | <http://localhost:8705> | Element (`chat`), with Synapse on 8706 | through Keycloak | |
| | <http://localhost:8707> | Docs (`docs`) | through Keycloak | |
| KVK | <http://localhost:8750> | Nextcloud | `sanne.verhoeven` | `KVK-demo-2026!` |
| | <http://localhost:8752> | Keycloak | `admin` | `admin` |
| | <http://localhost:8751> | Euro-Office (`office`) | opened from Nextcloud | |

In every demo the Nextcloud administrator is `admin` with password `admin`. Each demo README lists its other users. The passwords are public: use the demos only as demos.

Mail runs on one GreenMail that all demos share (`./demo infra up`, see [base/shared](base/shared/README.md)); each demo has its own mail domain, `<demo>.demo.example`, so inboxes stay apart. Open the Mail app: every user's account is already there. The weather on the start page comes from the internet, so it needs a connection.

## What is in it

Every demo is one Nextcloud with Conduction's apps inside it, next to PostgreSQL, Redis, Keycloak, a mail server (GreenMail) and a virus scanner (ClamAV) that checks every upload. The other services run in the demo that names them.

```mermaid
flowchart LR
    browser([Browser])

    subgraph nc["Nextcloud 35, one per demo (openDesk, MijnBureau)"]
        launchpad["Launchpad<br/>start page and widgets"]:::ours
        thematiq["thematiq<br/>house style: every token set, from zuiddrecht,<br/>kvk and rijkshuisstijl to frankendesk<br/>on La Suite's design"]:::ours
        openregister["OpenRegister<br/>registers, BRP and KVK demo data"]:::ours
        dossiq["dossiq<br/>cases"]:::ours
        pipelinq["pipelinq<br/>customer contact"]:::ours
        opencatalogi["OpenCatalogi<br/>publications (Zuiddrecht)"]:::ours
        learniq["learniq and decidiq<br/>(KVK)"]:::ours
        portaliq["PortalIQ<br/>public portals: Mijn KVK, MijnOverheid,<br/>Mijn Zuidwaard, Mijn Lindenmark, the Woo portal"]:::ours
        business["shillinq, humaniq and planninq<br/>finance, staff and field planning<br/>(Zuidwaard)"]:::ours
        useroidc["user_oidc<br/>login through Keycloak"]:::ncapp
        mailapp["Nextcloud Mail app<br/>a mailbox for every user"]:::ncapp
        iop["integration_openproject<br/>(Zuiddrecht)"]:::ncapp
        eoapp["Euro-Office connector<br/>(La Frankendesk)"]:::ncapp
    end

    pg[("PostgreSQL 17<br/>Nextcloud database")]:::infra
    redis[("Redis")]:::infra
    keycloak["Keycloak<br/>demo users (MijnBureau;<br/>openDesk uses Nubus)"]:::mijnbureau
    op["OpenProject 17.9<br/>(Zuiddrecht; La Frankendesk: projects)"]:::opendesk
    opdb[("OpenProject database<br/>in the demo's PostgreSQL (Zuiddrecht),<br/>its own PostgreSQL (La Frankendesk)")]:::infra
    eo["Euro-Office<br/>(La Frankendesk: office)<br/>in the Collabora slot"]:::choice
    matrix["Element and Synapse<br/>(La Frankendesk: chat)<br/>openDesk, MijnBureau"]:::opendesk
    xwiki["XWiki<br/>(La Frankendesk: wiki)"]:::opendesk
    docs["La Suite Docs<br/>(La Frankendesk: docs)<br/>also in openDesk and MijnBureau"]:::lasuite
    greenmail["GreenMail<br/>mail server inside the demo<br/>(openDesk: OX App Suite)"]:::choice

    browser --> launchpad
    browser --> portaliq
    browser --> keycloak
    useroidc --> keycloak
    matrix --> keycloak
    xwiki --> keycloak
    docs --> keycloak
    nc --> pg
    nc --> redis
    iop <--> op
    op --> opdb
    eoapp <--> eo
    mailapp <--> greenmail
    dossiq --> openregister
    pipelinq --> openregister
    opencatalogi --> openregister
    launchpad --> dossiq
    launchpad --> pipelinq
    launchpad --> business
    portaliq --> openregister
    business --> openregister

    subgraph legend["Legend"]
        direction LR
        l1["Conduction app"]:::ours
        l2["Nextcloud app"]:::ncapp
        l3["Part of openDesk"]:::opendesk
        l4["From La Suite numérique"]:::lasuite
        l5["Used by MijnBureau"]:::mijnbureau
        l6["Our choice where they differ"]:::choice
        l7["Infrastructure"]:::infra
    end

    classDef ours fill:#dbe9ff,stroke:#1a509f,color:#0b1f3a
    classDef ncapp fill:#e8f1fb,stroke:#0082c9,color:#0b1f3a
    classDef opendesk fill:#ffe9d6,stroke:#c25a00,color:#3a1a00
    classDef lasuite fill:#ebe9ff,stroke:#4844ad,color:#1d1a4d
    classDef mijnbureau fill:#ffe0ec,stroke:#a3195b,color:#3d0a22
    classDef choice fill:#e3f6e8,stroke:#2e7d32,color:#0f2e12
    classDef infra fill:#eeeeee,stroke:#666666,color:#222222
```

The choices we made:

- **One Nextcloud as the workplace.** Nextcloud is part of openDesk and MijnBureau. Launchpad, an app inside it, is the start page, where openDesk has a portal and MijnBureau has Bureaublad.
- **Office: Euro-Office, not Collabora Online.** openDesk and MijnBureau use Collabora in this slot. La Frankendesk uses Euro-Office, the office suite of Nextcloud and IONOS.
- **Mail: the Nextcloud Mail app on GreenMail.** openDesk ships OX App Suite, with Dovecot and Postfix behind it. MijnBureau lists La Suite's Messages. The demos share one [GreenMail](base/mail/README.md), a small mail server, instead of one each, and every user has a mailbox in it with the Mail app already set up. A few mails are waiting. Mail stays inside the demo: nothing goes out.
- **Login: Keycloak.** MijnBureau uses Keycloak; openDesk uses Univention's Nubus for its portal and identity management.
- **Design: thematiq.** La Frankendesk draws La Suite numérique's design language over Nextcloud with thematiq's `frankendesk` token set (built on its `lasuite` set). Zuiddrecht and KVK use their own token sets.

Where the parts come from, as listed by [openDesk](https://gitlab.opencode.de/bmi/opendesk/deployment/opendesk) (Element, Notes (aka Docs), CryptPad, Nextcloud, OX App Suite, XWiki, Nubus, OpenProject, Jitsi, Collabora) and by [MijnBureau](https://minbzk.github.io/mijn-bureau-infra/docs/components/bureaublad) (among others Keycloak, Bureaublad, Docs, Drive, Nextcloud, Collabora, Element, Messages, Meet).

## Inspired by

This idea is not new. [MijnBureau](https://github.com/MinBZK/mijn-bureau), by the Dutch Ministry of the Interior (BZK), explores open source collaboration software for, by and with governments. It puts parts of Germany's [openDesk](https://www.opendesk.eu/en) and France's [La Suite numérique](https://lasuite.numerique.gouv.fr/en) together in one workspace. We took our inspiration from it. The blog post [La Frankendesk](https://www.conduction.nl/academy/blog/la-frankendesk/) tells how La Frankendesk came about.

openDesk and MijnBureau both put a start page above the separate applications. openDesk has a portal with tiles: a click opens the application in a new tab. MijnBureau goes further with [Bureaublad](https://minbzk.github.io/mijn-bureau-infra/docs/components/bureaublad), a separate application that fetches data from the parts and shows it on one screen.

We chose a dashboard inside Nextcloud itself. Three reasons:

- **Fewer moving parts.** Launchpad is a Nextcloud app. There is no separate portal service with its own database, login and updates.
- **More functionality.** Files, calendar, contacts and the whole Nextcloud App Store come with it. The dashboard does not have to rebuild them.
- **Widgets from the apps themselves.** Every Nextcloud app can offer a widget, and Launchpad puts it on the dashboard. A new app brings its own widget. Nobody builds a connection per app.

## Licence

[EUPL-1.2](LICENSE). Made by [Conduction](https://conduction.nl). The house styles and logos of KVK, the Rijksoverheid, Baarn and every other real organisation in thematiq, and La Suite's design language, are not covered by this licence. They belong to their owners.
