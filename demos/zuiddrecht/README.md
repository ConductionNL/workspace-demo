# Gemeente Zuiddrecht

A workplace of the municipality of Zuiddrecht, which does not exist. Staff, groups, cases, customer contacts and start pages are filled in, in Zuiddrecht's house style. You try for yourself how a municipal workplace on Nextcloud works.

```bash
./demo up zuiddrecht
```

Open <http://localhost:8080> and log in as `pieter` with password `Zuiddrecht-demo-2026!`. OpenProject is on <http://localhost:8081>, Keycloak on <http://localhost:8082>.

## What is in it

- **Nextcloud 35**, the workplace itself.
- **[thematiq](https://github.com/ConductionNL/thematiq)** with the `zuiddrecht` token set: colours, typeface, logo and the three-colour stripe.
- **[Launchpad](https://github.com/ConductionNL/launchpad)**, the start page. Every member of staff lands on their own dashboard.
- **[OpenRegister](https://github.com/ConductionNL/openregister)**, the registers the apps below keep their data in.
- **[OpenCatalogi](https://github.com/ConductionNL/opencatalogi)**, where the municipality publishes Woo decisions.
- **[dossiq](https://github.com/ConductionNL/dossiq)**, case handling: permits, complaints, reports and grants.
- **[pipelinq](https://github.com/ConductionNL/pipelinq)**, customer contact: clients, contact persons and leads.
- **The other Conduction apps of the hosted tenant**, at the tenant's versions: [filinq](https://github.com/ConductionNL/filinq) (documents and signing), [stackiq](https://github.com/ConductionNL/stackiq) (the software catalogue), [shillinq](https://github.com/ConductionNL/shillinq) (bookkeeping), [portaliq](https://github.com/ConductionNL/portaliq) (the resident portal), [decidiq](https://github.com/ConductionNL/decidiq) (meetings and decisions), [buildiq](https://github.com/ConductionNL/buildiq) (the app builder), [keepiq](https://github.com/ConductionNL/keepiq) (the secrets vault), [hermiq](https://github.com/ConductionNL/hermiq) (AI agents) and [versioniq](https://github.com/ConductionNL/versioniq) (app versions, for the administrator).
- **Calendar** and **Mail**, Nextcloud's own apps. Mail is the [Nextcloud Mail](https://apps.nextcloud.com/apps/mail) app, version 5.13.4. The demo has no mail server, so there are no mailboxes: a user adds their own account. Mail, Calendar, dossiq and pipelinq are pinned in the top bar for everyone.
- **[OpenProject](https://www.openproject.org/) 17.9**, for projects and work packages, linked to Nextcloud with the [OpenProject Integration](https://apps.nextcloud.com/apps/integration_openproject) app. The work packages on the dashboards come from it.
- **[Keycloak](https://www.keycloak.org/)**, where the demo users live. Nextcloud logs in through it with OpenID Connect.

## Log in

Every member of staff has the password `Zuiddrecht-demo-2026!`.

| User | Who | What you see |
|---|---|---|
| `pieter` | Pieter Jansen, permits | Today, My workplace, Intranet, Permits team, Management information. Three permit cases in dossiq, the clients and leads in pipelinq |
| `marieke` | Marieke Jansen, team lead permits | Manages the Permits team dashboard |
| `sanne` | Sanne de Vries, permits | Permits team, may add widgets |
| `hanneke` | Hanneke Visser, management | Management information |
| `communicatie` | Communications team | Manages the Zuiddrecht intranet |
| `beheer` | Application manager | The admin pages |
| `nieuw` | Noor Nieuw, just started | The first visit, without a dashboard yet |

Log in two ways: type the user name and password on the login page, or click **Sign in with your municipal account** (Dutch: **Inloggen met uw gemeenteaccount**) and sign in at Keycloak. Both land you in the same account.

The same users exist in OpenProject, with the same password. Pieter, Marieke, Sanne and Hanneke have work packages there. OpenProject does not log in through Keycloak: its Community edition offers OpenID Connect only with an Enterprise token.

The administrator is `admin` with password `admin`, in Nextcloud, OpenProject and Keycloak (<http://localhost:8082/admin>).

## The demo registers

Cases and customer contacts refer to residents and businesses. They live in two fake registers in OpenRegister:

- **BRP**, the Personal Records Database: fictional residents with a citizen service number, such as Sanne de Vries (999994001).
- **KVK**, the Business Register: fictional businesses and branches with a KVK number, such as Slagerij Van der Berg (00001001).

All people, businesses and numbers are made up. The citizen service numbers are in the test range that is never issued to real people. They come with OpenRegister's Zuiddrecht example set, together with the staff, cases, customer contacts and publications of the story.

## Language

The demo starts in English. A user switches to Dutch under **Settings**, **Personal info**, **Language**. Dashboards, widgets, announcements and news follow the language. `./demo reset zuiddrecht --lang nl` starts the whole demo in Dutch. What stays in one language is listed in [docs/HOW-IT-WORKS.md](../../docs/HOW-IT-WORKS.md#what-stays-in-one-language).

## Another house style

The same demo wears any of thematiq's house styles, for example Gemeente Baarn or one of the schools. The people, cases and boards stay Zuiddrecht's.

```bash
./demo up zuiddrecht --style wilgenboom
./demo up zuiddrecht --style baarn --confirm
```

`--confirm` is for a set that is another organisation's house style; use it only with that organisation's permission. [House styles](../../docs/SETUPS.md#house-styles) lists every set and how it comes up.

## Settings

Copy `demos/zuiddrecht/.env.example` to `demos/zuiddrecht/.env`. The settings apply on the first start; change them, then `./demo reset zuiddrecht`.

| Setting | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | Port of Nextcloud |
| `OPENPROJECT_PORT` | `8081` | Port of OpenProject |
| `KEYCLOAK_PORT` | `8082` | Port of Keycloak |
| `ADMIN_PASSWORD` | `admin` | Password of the administrator, in Nextcloud and OpenProject |
| `DEMO_PASSWORD` | empty | Another password for the demo users, in Nextcloud, OpenProject and Keycloak |
| `DEMO_LANGUAGE` | `en` | Default language: `en` or `nl` |
| `TAG` | `latest` | Version of the images |

## The hosted tenant

The same demo runs publicly on the `zuiddrecht-prod` tenant, without Keycloak, OpenProject, Calendar, Mail or a mail server. The platform installs the apps and writes the tenant's system config; one line of that config makes OpenRegister install the house style, the users, the start pages and the example data. No shell and no `occ` are needed. [tenant/README.md](tenant/README.md) gives the config and says where each step of the former `setup.sh` went.

## Local and hosted

The Conduction apps are the ones the `zuiddrecht-prod` tenant enables, at the same release packages: `demos/zuiddrecht/apps.env` pins each to the version in `tenant.apps.versions` of the tenant file (`nextcloud-platform/values/tenants/tenant-zuiddrecht-prod.yaml` in ConductionNL/nextcloud-base). What differs:

- **Local only:** Keycloak, OpenProject with its integration app, Calendar, Mail with the demo mail server, and Euro-Office. The hosted tenant has none of them.
- **Not here:** the `registration` app. The tenant file still enables it, but self-registration is off for Zuiddrecht: staff and demo accounts come from the Keycloak realm.
- **OpenCatalogi:** built from commit 146ace6f, the fix for the value-list refresh (opencatalogi#4110), instead of the tenant's 2.2.0-dev.20261222082348, which cannot refresh the value lists. It goes back to the tenant's version once the tenant's pin carries the fix.
- **Language:** the hosted tenant starts in Dutch (the fleet's `default_language` is `nl`); the local demo starts in English. Set `DEMO_LANGUAGE=nl` for the hosted default.
- **Start page widgets:** the local start page shows the weather for Zuiddrecht; on the hosted tenant the weather widget says it is not set up yet. The local Calendar today and My work packages widgets are filled from Calendar and OpenProject, which the hosted tenant does not have, so there they stay empty or are left out. The top bar shows Mail and Calendar locally only.
- **How the example set arrives:** the tenant installs it from its system config (`openregister.example_sets`, daily, with hardening, adopting pieter, marieke and sanne); the local seed installs the same set once with `occ openregister:example-set:install zuiddrecht --daily` and puts the snapshot in the image.

### Keeping the pins level with the tenant

When the tenant file moves a version, change the matching `<APP>_VERSION` line in `demos/zuiddrecht/apps.env` to the same value and run `./demo build zuiddrecht`. A new app in the tenant's `enabled` list gets a `<APP>_VERSION` line, a place in `APPS`, an `occ app:enable` in `snapshot/seed.sh` and a name in the `enabled` line of `smoke.sh`. An app the tenant drops loses all four.

## Measured against the boards

The boards in [.github/compdiff/zuiddrecht.tsv](../../.github/compdiff/zuiddrecht.tsv) are the top bar, the sidebar, the apps menu, the login page and the start pages per role. See [docs/SETUPS.md](../../docs/SETUPS.md#measuring-against-the-boards).
