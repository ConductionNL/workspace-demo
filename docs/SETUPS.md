# Setups

Every way to run the demos, what each one costs and how to change it.

## Each demo alone

| Command | What runs | Open |
|---|---|---|
| `./demo up municipality` | Nextcloud, PostgreSQL, Redis, OpenProject, Keycloak, GreenMail | <http://localhost:8080> |
| `./demo up frankendesk` | Nextcloud, PostgreSQL, Redis, Keycloak, GreenMail | <http://localhost:8700> |
| `./demo up public-body` | Nextcloud, PostgreSQL, Redis, Keycloak, GreenMail | <http://localhost:8750> |
| `./demo up conduction` | Nextcloud, PostgreSQL, Redis | <http://localhost:8810> |

Without the script: `DEMO=zuiddrecht docker compose up -d`. Put `DEMO=zuiddrecht` in `./.env` and a plain `docker compose up -d` starts it.

Add `--wait` to return only when every container reports healthy.

## Demos side by side

Every demo has its own Compose project, network and ports, so they run together:

```bash
./demo up municipality
./demo up frankendesk
./demo up public-body
./demo status
```

Their default ports do not overlap: Zuiddrecht 8080 to 8082, La Frankendesk 8700 to 8707, KVK 8750 and 8752. Memory adds up: see [What it costs](#what-it-costs).

## Optional parts

| Part | Profile | Zuiddrecht | La Frankendesk | KVK |
|---|---|---|---|---|
| Office (Euro-Office) | `office` | no | `--with office` | `--with office`, the shared one on :8090 (base/shared) |
| Chat (Element and Synapse) | `chat` | no | `--with chat` | no |
| Wiki (XWiki) | `wiki` | no | `--with wiki` | no |
| Projects (OpenProject) | `projects` | always on, linked to Nextcloud | `--with projects`, not linked | no |
| Docs (La Suite Docs) | `docs` | no | `--with docs` | no |
| Mail | none | Mail app on GreenMail | Mail app on GreenMail | Mail app on GreenMail |
| Calendar, Contacts, Talk, Deck | none | Calendar | all four | Calendar, Contacts, Talk |

`./demo up frankendesk --with all` starts every part. `./demo profiles <demo>` lists the parts a demo has.

Zuiddrecht's OpenProject is part of its snapshot: its database sits in the demo's PostgreSQL, and every user is connected to it ahead of time. So it is not a profile there.

## Mail

Every demo runs GreenMail, a small mail server, next to Nextcloud. It is always on. Its image takes 0.3 GB of disk, and it used 60 MB of memory with the Zuiddrecht mailboxes loaded.

| | |
|---|---|
| IMAP | `mail`, port 3143, no encryption |
| SMTP | `mail`, port 3025, no encryption |
| Login | the user's email address, such as `pieter@zuiddrecht.example` |
| Password | `demo`. GreenMail accepts any password; these values are public. |

Mail stays inside the demo. GreenMail delivers every message to its own mailboxes, whatever the address, and sends nothing out. Its ports are only reachable on the demo's Docker network.

Every user has a Mail account in Nextcloud, set up on the first start of the container. The main characters find a few mails waiting, some unread, one with a PDF attached. They are in `demos/<demo>/mail/`, one folder per address. GreenMail keeps mail in memory: a restart of the `mail` container empties the mailboxes and loads those mails again.

To use the same mail server with another Nextcloud, see [base/mail](../base/mail/README.md).

## What it costs

Measured on 2 December 2026 on a busy laptop: Docker Desktop on WSL2, 23 GB of memory, several other stacks running. Memory is `docker stats` a few minutes after the start, with no one logged in; opening dossiq and pipelinq adds a few hundred MB to Nextcloud. Disk is the size of the images.

| Setup | Images on disk | Memory in use | Ready after `./demo up --wait` |
|---|---|---|---|
| Zuiddrecht | 6.4 GB (demo 4.3 GB, database 0.7 GB, OpenProject 0.9 GB, Keycloak 0.5 GB) | 2.0 GB: OpenProject 0.8, Keycloak 0.7, Nextcloud 0.4, PostgreSQL 0.1 | 107 s. Nextcloud answered after 11 s; OpenProject and Keycloak take the rest. |
| La Frankendesk | 5.1 GB (demo 4.0 GB, database 0.6 GB, Keycloak 0.5 GB) | 1.0 GB: Keycloak 0.6, Nextcloud 0.3, PostgreSQL 0.1 | Nextcloud answered after 5 s. Keycloak was healthy within the 108 s of the run below. |
| La Frankendesk `--with office` | + 3.1 GB | + 2.2 GB for Euro-Office | 108 s for everything |
| KVK | 5.8 GB (demo 4.6 GB, database 0.7 GB, Keycloak 0.5 GB) | 1.1 GB: Keycloak 0.7, Nextcloud 0.3, PostgreSQL 0.1 | 40 s. Nextcloud answered after 4 s. |

La Frankendesk's other parts, measured on 30 November 2026 on the same laptop, each started fresh on top of the core:

| Part | Images on disk | Memory in use | Ready after |
|---|---|---|---|
| `chat` | 0.6 GB | 0.1 GB | 40 seconds |
| `projects` | 1.2 GB | 0.6 GB | 9 minutes, most of it loading OpenProject's database |
| `wiki` | 1.9 GB | 1.6 GB | 11 minutes, including the install and one restart |
| `docs` | 1.6 GB | 1.1 GB | 34 seconds |

Every demo also runs ClamAV, which scans each upload: OpenRegister accepts no file without a working scanner. It adds about 0.2 GB of image and 1 to 1.5 GB of memory per demo, and needs a minute or two after the start before uploads work. The measurements above were made before ClamAV was added.

Everything of La Frankendesk together needs about 12 GB of disk and 5 to 7 GB of memory. The three demos side by side, without La Frankendesk's parts, need about 4 GB of memory, and 6 GB with Euro-Office.

Building a demo yourself needs more: the build stage, the `apps` image and the snapshot take another 5 to 10 GB while it runs. A build took 28 minutes for La Frankendesk (two apps built from source) and 74 minutes for KVK (seven apps from source). Zuiddrecht, with every app from a release, took 88 minutes of wall-clock time on a laptop that went to sleep in between; OpenProject's migrations and seed are the longest step.

## Language

| Demo | Default | Other |
|---|---|---|
| Zuiddrecht | English | Dutch |
| La Frankendesk | English | Dutch |
| KVK | English | Dutch |

Each user switches under **Settings**, **Personal info**, **Language**. Every demo starts in English. To start a whole demo in Dutch, give `--lang nl`: `./demo reset public-body --lang nl`. The language applies on the first start of the containers, so use it with `reset` or on a demo that is not running. `DEMO_LANGUAGE=nl` in `demos/<demo>/.env` does the same for every start. An administrator sets it for one person:

```bash
DEMO=zuiddrecht docker compose exec -u www-data nextcloud php occ user:setting pieter core lang nl
```

Dates follow the **Locale** setting, not the language. What stays in one language is in [HOW-IT-WORKS.md](HOW-IT-WORKS.md#what-stays-in-one-language).

## Behind a domain with HTTPS

Put each demo behind a reverse proxy that ends TLS, one domain per service, and set the addresses in `demos/<demo>/.env`. The values apply on the first start of the containers, so start over after a change: `./demo reset <demo>`.

Zuiddrecht, with three domains:

```bash
TRUSTED_DOMAINS=localhost zuiddrecht.example.nl
OVERWRITE_PROTOCOL=https
OVERWRITE_CLI_URL=https://zuiddrecht.example.nl
NEXTCLOUD_URL=https://zuiddrecht.example.nl
OPENPROJECT_URL=https://openproject.zuiddrecht.example.nl
OPENPROJECT_HOST=openproject.zuiddrecht.example.nl
OPENPROJECT_HTTPS=true
KEYCLOAK_URL=https://login.zuiddrecht.example.nl
KEYCLOAK_CLIENT_SECRET=a-long-secret-of-your-own
ADMIN_PASSWORD=your-own
DEMO_PASSWORD=your-own
```

The proxy sends the first domain to `PORT`, the second to `OPENPROJECT_PORT` and the third to `KEYCLOAK_PORT`. Nextcloud and OpenProject call each other on these addresses, so the server must reach its own domains. The first start writes the new addresses into both.

KVK takes the same `TRUSTED_DOMAINS`, `OVERWRITE_PROTOCOL`, `OVERWRITE_CLI_URL`, `NEXTCLOUD_URL`, `KEYCLOAK_URL` and `KEYCLOAK_CLIENT_SECRET`.

La Frankendesk takes `TRUSTED_DOMAINS` (keep `nextcloud` in it: Euro-Office calls Nextcloud by that name), `OVERWRITE_PROTOCOL`, `OVERWRITE_CLI_URL`, `NEXTCLOUD_URL`, `KEYCLOAK_URL`, `OFFICE_URL` and `OFFICE_JWT_SECRET`. Its optional parts are wired to `localhost` ports in `keycloak/realm.json` and `matrix/`; on a domain, change those files too.

## Building your own images

The images are published to ghcr.io by the `Image` workflow, which runs only when started by hand. To build a demo on your own machine:

```bash
./demo build zuiddrecht
./demo up municipality
```

`./demo build` runs [`base/snapshot.sh`](../base/snapshot.sh) and builds `ghcr.io/conductionnl/workspace-demo-<demo>` and `-<demo>-db` with the tags `latest` and `local`. `up` then starts your local build; without one it starts the published images the compose file pins (a `sha-<commit>` tag, moved by the Image workflow on every publish from main). `TAG=<tag> ./demo up <setup>` starts any other published tag. A build needs internet and, for apps built from source, a GitHub token: the script takes `GITHUB_TOKEN` or the token of `gh auth`, so composer is not rate limited.

### Pinning an app to a commit

The pins shared by every demo are in `base/apps.env`; a demo's own exceptions are in `demos/<demo>/apps.env` (see [Apps and pins](HOW-IT-WORKS.md#apps-and-pins)). Change one there, or give it for one build of one demo:

```bash
THEMATIQ_REF=feat/my-change ./demo build kvk        # a branch
LAUNCHPAD_REF=a515f775b09ad7ff98979cf50030f55fa99dbfa6 ./demo build zuiddrecht
THEMATIQ_REF=v1.2.55-unstable.20261201170057 ./demo build frankendesk   # back to a release
```

A ref that starts with `v` is a release package. Any other ref is built from source the way the app's release does. A pin given this way is an exception for that build only: the central image keeps its own pins. Pins work for thematiq, launchpad, OpenRegister, dossiq, pipelinq, OpenCatalogi, learniq, decidiq, portaliq, buildiq, shillinq, humaniq and planninq.

The `Image` workflow takes the same pins as inputs, resolves a branch to its commit, builds, starts the demo, runs its smoke test and compdiff, and publishes both images for amd64 and arm64.

With `screenshots` on, the default, it also retakes the README screenshots after a green smoke test: `docs/screenshots/<name>-login.png` and `<name>-start.png`, where `<name>` is the demo or the `style` it was switched to. Each is taken by the board that draws it, the `/login` row and the `LpToday` (else `LpStart`) row of the demo's compdiff spec: same route, account, language and width, at the board's height, once no widget is still loading. On `main` with `push` on, the workflow opens a pull request with the pictures that changed. Locally, against a running demo: `STYLE=<set> .github/screenshots/take.sh <demo> <design-system checkout>`.

## Checking a running demo

```bash
./demo check municipality
```

runs `demos/<demo>/smoke.sh`: the apps, the token set, the logins, Keycloak, the example data and, for La Frankendesk, each optional part that runs.

## Measuring against the boards

compdiff, in [design-system](https://github.com/ConductionNL/design-system) (`scripts/screens/compdiff`), compares each board of a demo with the running demo, component by component. The boards and their routes and accounts are in `.github/compdiff/<demo>.tsv` and `<demo>.env`. A demo with a `<demo>.baseline.json` fails the measure when a board gets more flags than the baseline; the KVK demo has no baseline yet and only reports.

Run it locally against a running demo, with Node and a design-system checkout:

```bash
git clone --depth 1 https://github.com/ConductionNL/design-system ../design-system
./demo up municipality --wait
./demo measure zuiddrecht ../design-system out/compdiff-zuiddrecht
```

The measure installs Playwright 1.63.0 from npm into a temporary folder and uses the system Chrome when there is one. When npm is slow, point `PLAYWRIGHT_MODULE` at a `node_modules/playwright` you already have:

```bash
PLAYWRIGHT_MODULE=$HOME/tools/node_modules/playwright ./demo measure zuiddrecht ../design-system out/compdiff-zuiddrecht
```

A demo in another house style is measured against that style's boards: give the style with `--style` (or `STYLE=<set>`), or measure a setup by name, which takes the style it starts in. The specs are named `<folder>-<style>.tsv`, with a `<folder>-<style>.env` when the style's boards show other people; without one, `<folder>.tsv` and `<folder>.env` are used.

| Setup and style | Command | Specs | Boards |
|---|---|---|---|
| Ministry, `rijkshuisstijl` | `./demo measure ministry ../design-system` | `frankendesk-rijkshuisstijl.tsv`, `.env` | the 17 `rijkshuisstijl-*` boards, as the voorbeeldzaken cast (SignInDark is not measured) |
| Ministry, `frankendesk` | `./demo measure frankendesk ../design-system` | `frankendesk.tsv` | the La Frankendesk boards |
| Municipality, `baarn` | `./demo measure municipality ../design-system --style baarn` | `zuiddrecht-baarn.tsv` | Zuiddrecht's boards drawn in Baarn's style (`?ds=baarn`) |

A baseline only counts for the style it was measured in, so `zuiddrecht.baseline.json` guards Zuiddrecht and not Baarn.

The reports (`.md`, `.json`) and both screenshots per board land in the output folder, with `counts.md`. The measure reads the demo's address from its running container, so it works on any port. When a count drops, copy the new counts from `counts.json` into the baseline in a pull request.

## Resetting

| Command | What it does |
|---|---|
| `./demo down <demo>` | Stops the demo and removes its containers, with every change in them |
| `./demo up <demo>` | Starts a clean demo again |
| `./demo reset <demo> [--with ...]` | Both in one go |
| `DEMO=<demo> docker compose stop` | Pauses the demo and keeps everything |
| `DEMO=<demo> docker compose start` | Carries on |

The demos live in their containers, not in volumes. The one exception is La Frankendesk's Docs, whose signing keys sit in the volume `docs-keys`; `./demo down frankendesk -v` removes that too.

## Troubleshooting

| What you see | What to do |
|---|---|
| `port is already allocated` | Another program uses the port. Set other ports in `demos/<demo>/.env`. |
| `all predefined address pools have been fully subnetted` | Docker has no free networks left. Set `SUBNET=10.250.80.0/24` (or another free range) in `demos/<demo>/.env`. |
| `manifest unknown` or `denied` when pulling a `workspace-demo` image | The images are not published yet. Build them with `./demo build <demo>`. |
| `Access through untrusted domain` | The address is not in `TRUSTED_DOMAINS`. Add it and reset the demo. |
| **Log in with Keycloak** fails | Keycloak takes up to a few minutes after the first start. Check `./demo status <demo>`. |
| Work packages stay empty in Zuiddrecht | OpenProject is still starting. It needs about 1 GB of memory. |
| A La Frankendesk tile leads nowhere | The part behind it is a profile you did not start. |
| The weather card is empty | The weather comes from met.no and needs internet. |
| Unread mail stays empty right after the start | The first start fetches the mail in the background, which takes up to half a minute. Reload the page. |

## House styles

Every demo can wear another house style: one of the token sets in thematiq. You pick the style. The demo's own people, cases and boards stay, so Baarn shows Zuiddrecht's cases in Baarn's colours, logo and layout.

```bash
./demo styles municipality                       # every set, with its id
./demo up municipality --style wilgenboom        # start in another style
./demo style municipality vaartveld              # switch a running demo
./demo reset municipality                        # back to the demo's own style
```

A set that is another organisation's house style is refused until you add `--confirm`. Add it only when that organisation allows it. The confirmation goes in the demo's database and is gone after `./demo reset`.

Some sets leave the logo to the administrator, Baarn among them. The demo ships such logos in [styles/](../styles/README.md) and uploads the one for the set you pick.

The documents a case starts from wear the style too. A new Collegeadvies takes the style's organisation name, colour and logo instead of Zuiddrecht's (dossiq's `starting_documents_follow_house_style`, switched on by every style switch).

| Organisation | Set | How to bring it up | Own data |
|---|---|---|---|
| Gemeente Zuiddrecht | `zuiddrecht` | `./demo up municipality` | yes |
| La Frankendesk | `frankendesk` | `./demo up frankendesk` | yes |
| KVK | `kvk` | `./demo up public-body` | yes |
| Rijksoverheid | `rijkshuisstijl` | `./demo up municipality --style rijkshuisstijl --confirm` | no, Zuiddrecht's |
| Gemeente Baarn | `baarn` | `./demo up municipality --style baarn --confirm` | no, Zuiddrecht's |
| Basisschool De Wilgenboom | `wilgenboom` | `./demo up municipality --style wilgenboom` | no, Zuiddrecht's |
| Zuiddrecht College | `vaartveld` | `./demo up municipality --style vaartveld` | no, Zuiddrecht's |
| Esdoornveen, mbo college | `esdoornveen` | `./demo up municipality --style esdoornveen` | no, Zuiddrecht's |
| Warmtepompacademie | `warmtepompacademie` | `./demo up municipality --style warmtepompacademie` | no, Zuiddrecht's |
| La Suite numérique | `lasuite` | `./demo up frankendesk --style lasuite` | no, La Frankendesk's |
| Gemeente Den Haag | `denhaag` | `./demo up municipality --style denhaag` | no, Zuiddrecht's |
| Any other municipality or organisation in thematiq | see `./demo styles` | `./demo up municipality --style <set>`, with `--confirm` when it is that organisation's house style | no, Zuiddrecht's |

The sets of Baarn and the four schools have their own screen designs too, on [identity.conduction.nl/screens](https://identity.conduction.nl/screens). Those set the target for a full demo of their own: own people, cases and boards, and their own pair of images. That waits for one shared apps image. With it, a new demo adds only its data, a few hundred MB, instead of 5 to 6 GB.

The Rijksoverheid allows its house style only for work it commissions. The house styles of KVK, Baarn and every other real organisation belong to that organisation. They are not covered by this repository's licence.

Without the `demo` script, the same commands run through `occ`:

```bash
docker compose -p workspace-demo-zuiddrecht exec -u www-data nextcloud php occ thematiq:theme:list
docker compose -p workspace-demo-zuiddrecht exec -u www-data nextcloud php occ thematiq:theme:set <set> --sync-core
```

