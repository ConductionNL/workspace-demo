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
- **[PortalIQ](https://github.com/ConductionNL/portaliq)**, the site `zuiddrecht`: the public site zuiddrecht.nl and the resident portal Mijn Zuiddrecht, as on the hosted tenant. Open it at <http://127.0.0.1:8080/index.php/apps/portaliq/site?portal=zuiddrecht>. Locally it claims no host name, so it is opened by its slug, on `127.0.0.1` rather than `localhost`: a resident's portal session belongs to one host, so the site gets its own origin next to the workplace, as in the `conduction` demo. Self-registration is off, as on the hosted tenant: the demo does not enable the registration app, so the sign-in page of Mijn Zuiddrecht shows no "Account aanmaken". Residents and staff come from the Keycloak realm.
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

## Measured against the boards

The boards in [.github/compdiff/zuiddrecht.tsv](../../.github/compdiff/zuiddrecht.tsv) are the top bar, the sidebar, the apps menu, the login page and the start pages per role. See [docs/SETUPS.md](../../docs/SETUPS.md#measuring-against-the-boards).
