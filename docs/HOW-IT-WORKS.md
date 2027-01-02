# How it works

## The layout of this repository

| Path | What it holds |
|---|---|
| [`demo`](../demo) | The script you start, stop, build and check demos with. Every command is a thin layer over `docker compose`. |
| [`compose.yaml`](../compose.yaml) | The one entry point. `DEMO` picks the demo; each demo is its own Compose project, `workspace-demo-<demo>`. |
| [`base/`](../base) | What every demo shares: [`apps.env`](../base/apps.env) (the apps and pins of the central image), the [Dockerfile](../base/Dockerfile), the app builders, the [entrypoint](../base/entrypoint.sh), the [snapshot script](../base/snapshot.sh) and the [Compose services](../base/compose.yaml) for the database, Redis, Nextcloud and Keycloak. |
| `demos/<demo>/` | What makes a demo: `apps.env` (which central apps it carries, and its exceptions), `compose.yaml` (services, ports, profiles), `snapshot/` (seed and hooks), `image/` (files the image carries), `keycloak/realm.json` (users), `smoke.sh` and a README. |
| [`.github/compdiff/`](../.github/compdiff) | The boards each demo is measured against, the accounts compdiff logs in with, and the baselines. |
| [`.github/workflows/image.yml`](../.github/workflows/image.yml) | Publishes one demo's images. It runs only when started by hand. |
| `out/<demo>/` | The snapshot a build writes. Not in git. |

## Why a demo starts in seconds

Installing Nextcloud, enabling a dozen apps and loading a demo story takes many minutes; with the apps built from source, a whole demo build took 28 to 88 minutes here. The demos do that once, when the images are built, not when you start them.

[`base/snapshot.sh`](../base/snapshot.sh) builds the `apps` stage of the Dockerfile: the central image (see [The central image](#the-central-image)) with the demo's exceptions on top, so every app of the demo is in place and nothing is installed. It starts that image next to an empty PostgreSQL, sharing its network namespace, installs Nextcloud and runs the demo's `snapshot/seed.sh` inside it. The seed enables the apps, then runs [`base/register-import-check.sh`](../base/register-import-check.sh), which stops the build with the app, the missing schema slugs and the logged refusal when OpenRegister left a schema out of an app's register (`occ app:enable` reports success in that case; a pin that drifted from an app shows up here instead of as a refused example set later; `sh base/test-register-import-check.sh` tests it). It sets the thematiq token set, loads the example set and the Launchpad boards. Hooks in `snapshot/hooks.sh` run on the host before and after the seed; Zuiddrecht's start OpenProject next to Nextcloud, fill it and link the two.

The result goes to `out/<demo>/`: the database as an SQL dump, and Nextcloud's `config.php`, data directory and `.htaccess`. None of it depends on the processor, so one snapshot serves amd64 and arm64.

Then two images are built from it:

- `ghcr.io/conductionnl/workspace-demo-<demo>-db` is PostgreSQL 17 with the dump already restored, in a data directory outside the image's volume. A new container starts on it at once.
- `ghcr.io/conductionnl/workspace-demo-<demo>` is the central image with the demo's own layers: its exceptions, the config and the data directory. Nextcloud is served from `/usr/src/nextcloud`, so nothing is copied into a volume at start.

That is one image pair per demo, on one shared base. Every container starts from the same installed state, and `down` followed by `up` gives a clean demo again.

## Apps and pins

The apps and their pins live in one place, [`base/apps.env`](../base/apps.env). Each demo's `demos/<demo>/apps.env` holds only what is different about that demo.

In `base/apps.env`:

- `<APP>_VERSION` is a ConductionNL release package. A non-empty `<APP>_REF` builds that commit or branch from source instead, the way the app's release workflow does: `npm ci`, `npm run build`, `composer install --no-dev` and the same file selection ([`base/build-app.sh`](../base/build-app.sh)). That puts a merged change in the demos before the app's next release. Every app with a pin is in the central image.
- `RELEASE_APPS` and `RELEASE_URLS`: other Nextcloud apps, from their GitHub releases.
- `APPSTORE_APPS`: apps from the Nextcloud app store, at their newest release for this Nextcloud ([`base/appstore-apps.sh`](../base/appstore-apps.sh)).

In `demos/<demo>/apps.env`, the exceptions:

- `APPS`: the apps of the central image this demo carries. The others are taken out of the demo's image, so a demo enables, scans and shows what it did before. Without an `APPS` line a demo carries every central app.
- An `<APP>_REF` or `<APP>_VERSION`: this demo needs that app at another pin, or an app the central image does not have. It is built for this demo and replaces the central copy. La Frankendesk, KVK and the ministry keep the pins their movies and boards were measured on this way.
- `RELEASE_APPS`, `RELEASE_URLS` and `APPSTORE_APPS`: other apps, or another version of a central one. Northwind keeps Contacts 8.5.1; KVK takes Mail, Talk and Contacts from the app store.
- `REQUIRED_FILES`: files the seed needs. The build stops when one is missing, or when an app named in `APPS` is not there.

An app update is one line in `base/apps.env`, then a new build of each demo. A demo whose exception is no longer needed loses that line, and then follows the central pin.

## The central image

`ghcr.io/conductionnl/workspace-demo-apps` is Nextcloud with every app of `base/apps.env` in place, nothing installed: the `central` stage of the [Dockerfile](../base/Dockerfile). Every demo image starts from it.

```
workspace-demo-apps:<key>           Nextcloud + every app of base/apps.env (shared)
 └─ workspace-demo-<demo>:latest    minus the apps not in APPS
                                    + the demo's exception apps
                                    + its image/ files, config and snapshot data
```

The tag is the key of its inputs ([`base/build-key.sh`](../base/build-key.sh) `base`): the resolved pins of `base/apps.env`, the Dockerfile, the app scripts and today's app store releases. The same inputs give the same key, so the image is built once per change of the app set and then reused by every demo.

[`base/central-image.sh`](../base/central-image.sh) gets it for a build. It takes the image from this machine when it is there, else from ghcr.io, else builds it. The apps from source come from the per-app build cache, `workspace-demo-app-cache` ([`base/prebuild-apps.sh`](../base/prebuild-apps.sh) `base`), into `out/apps-central/`. A demo's exceptions go to `out/apps/`, so a demo can pin an app at another commit than the central image.

`./demo build <demo>` runs `base/central-image.sh` first and builds the demo on it (`--build-arg APPS_IMAGE=...`). The Image workflow does the same, through `./demo build`. When it publishes, it pushes the central image under its key before the demo images, and on `main` also as `latest`. A publish from `main` then opens a pull request that moves the demo's compose default to the run's `sha-<commit>` tag; once merged, `./demo up` starts exactly those images, never a moving `latest`. A demo run whose central key is already on ghcr.io pulls it and builds only the demo's own layers. Nothing changes for `./demo up <setup>`: it still pulls `workspace-demo-<demo>` and `workspace-demo-<demo>-db`, and Docker fetches the central layers with them.

What it costs on disk:

- Two demos on one machine share the central layers, the larger part of each image. Before, each demo carried its own copy. The Image run summary lists the sizes.
- A demo with exceptions carries the central copy of each replaced app too, in a lower layer. Taking an app out of the image does not shrink it either. A demo with many exceptions, such as La Frankendesk, is somewhat larger on its own than before. It shrinks back as its exceptions move onto the central pins.
- On ghcr.io each layer is stored once, so every demo built on the same central key adds only its own layers.

## The first start of a container

The images are the same for everyone, so the [entrypoint](../base/entrypoint.sh) gives each new container what must not be shared, once:

1. Nextcloud's `secret` and `passwordsalt`, random, in `config/secret.config.php`.
2. The admin password and the demo password from the environment, when they differ from the defaults.
3. The language: when `DEMO_LANGUAGE` differs from the language the snapshot was seeded in, it becomes the default, and accounts that carry the snapshot's language follow it.
4. Keycloak as the OpenID Connect provider (`user_oidc`). This happens here and not in the snapshot, because user_oidc encrypts the client secret with the instance secret, which is new in every container.
5. The demo's own first start, when it has one. Zuiddrecht's [`first-start.php`](../demos/zuiddrecht/image/first-start.php) points Nextcloud and OpenProject at each other's address when you changed a port or a domain, moves the work package dates to today, and sets the OpenProject passwords.
6. The day's calendar and mail ([`workday.php`](../base/workday.php)). The calendar events move to the day the container starts, and every user gets a Mail account on the demo's mail server. Mail encrypts the password with the instance secret, so the accounts cannot be in the snapshot. Then, while Apache starts, the mail is fetched in the background, which takes up to half a minute.

Values encrypted with the instance secret would be unreadable in a new container, so the snapshot drops them: the Web Push keys, OpenRegister's tenant keys and audit chain boundary, and dossiq's two development API consumers. The snapshot script stops when the dump still holds an encrypted value.

Keycloak imports the demo's `keycloak/realm.json` at every start. The realm holds the same users as the demo, with the demo password, and a client for Nextcloud whose address and secret come from the environment.

Some values are the same in every copy of an image: Nextcloud's `instanceid`, the database passwords, Zuiddrecht's OAuth keys between Nextcloud and OpenProject, and the tokens that connect its demo users to OpenProject. The databases are only reachable inside the demo's Docker network. Use the demos for demonstrations, not for real data.

## The day of the demo

A snapshot is built once and started days later. A start page with yesterday's meetings would look stale, so the parts that follow the day are made to follow it:

- **Calendar.** The seed gives the main characters a calendar with meetings today, tomorrow and later in the week, from `demos/<demo>/snapshot/workday.json`. Each event remembers the day it was made for; the first start moves it by the days since then.
- **Mail.** The mails carry a date such as `35 minutes ago`, which becomes a real date each time GreenMail loads them.
- **Cases and work packages.** dossiq's example sets install with `--daily`, and Zuiddrecht's first start moves the OpenProject dates.
- **Weather.** The seed sets a location for every user: Zuiddrecht (at the coordinates of Dordrecht) and Brussels for La Frankendesk. The KVK start page has no weather. The weather itself comes from met.no, over the internet.

## Mail

Every demo runs GreenMail next to Nextcloud, from [`base/mail`](../base/mail/README.md). It holds a mailbox for every address and delivers only to those. Nothing leaves the demo.

The mailboxes of the main characters are in `demos/<demo>/mail/<address>/INBOX/`, one `.eml` file per mail. GreenMail keeps mail in memory and loads these files at every start of its container. A header `X-Demo-Read: yes` loads a mail as read.

On the first start of Nextcloud, every user with an email address gets a Mail account at that address, with password `demo`. That is how the "Unread mail" card fills: it reads Mail's own copy, which the first start fetches. The card is a Nextcloud widget, read through the Dashboard app's API, so the Dashboard app stays enabled and is only hidden from the menu.

## Several demos side by side

`compose.yaml` names the project `workspace-demo-${DEMO}` and includes `demos/${DEMO}/compose.yaml`. Each demo has its own project, network, containers and default ports, so `./demo up zuiddrecht` and `./demo up kvk` run next to each other, and `./demo down kvk` leaves Zuiddrecht alone.

Settings are per demo too. Compose reads `demos/<demo>/.env` for that demo, and `./.env` for every demo. A variable in your shell wins over both.

## Profiles

La Frankendesk's optional parts are Compose profiles: `office`, `projects`, `wiki`, `chat` and `docs`. `./demo up frankendesk --with chat,wiki` becomes `docker compose --profile chat --profile wiki up -d` with `DEMO=frankendesk`. `./demo down`, `status` and `logs` use every profile, so they also reach parts you started earlier.

## What stays in one language

The demos ship English and Dutch. Each user reads the language set under **Personal info**. Zuiddrecht's accounts carry English from the snapshot. KVK's and La Frankendesk's accounts carry none until they first log in: Nextcloud then stores the browser's language for the account, so an English browser makes that account English, and the demo's default language applies only to a browser that asks for neither. Not everything follows the language:

- The demo data of dossiq and pipelinq is Dutch and English mixed, as the apps ship it. In Zuiddrecht's **My cases**, statuses such as **In behandeling** sit next to **In progress**.
- The category of a news item, such as **Information**, stays English.
- OpenProject has its own language setting, under **My account**. Work package statuses follow that.
- Dates follow the **Locale** setting, not the language.
- Keycloak's login page follows the browser's language for the realms that allow both (Zuiddrecht, KVK). La Frankendesk's realm has no languages set and shows English.
- XWiki, Element, Synapse and Docs follow their own settings.

## Known limits

- **OpenProject Community has no single sign-on.** OpenID Connect in OpenProject needs the `sso_auth_providers` feature of an Enterprise token. The demos give OpenProject the same users and password as Keycloak instead.
- **Mail stays inside.** GreenMail delivers to its own mailboxes only, and it forgets new mail when its container restarts.
- **The weather needs internet.** Without a connection, the weather card says the weather is unavailable.
- **Fixed ports in La Frankendesk's optional parts.** OpenProject, XWiki, Element, Synapse and Docs run on 8703 to 8707, because the Keycloak clients and the Matrix configuration name those addresses.
- **XWiki needs internet on its first start.** It downloads its standard flavor and the OpenID Connect extension, then restarts once.
- **Docs keeps its signing keys in a volume**, `docs-keys`. `./demo down frankendesk` keeps it; `./demo down frankendesk -v` removes it.
- **Large images.** Every demo image carries a complete Nextcloud with its apps: 3 to 5 GB each, see [SETUPS.md](SETUPS.md#what-it-costs). Demos built on the same central image share most of that, see [The central image](#the-central-image).
