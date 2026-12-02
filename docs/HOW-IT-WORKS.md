# How it works

## The layout of this repository

| Path | What it holds |
|---|---|
| [`demo`](../demo) | The script you start, stop, build and check demos with. Every command is a thin layer over `docker compose`. |
| [`compose.yaml`](../compose.yaml) | The one entry point. `DEMO` picks the demo; each demo is its own Compose project, `workspace-demo-<demo>`. |
| [`base/`](../base) | What every demo shares: the [Dockerfile](../base/Dockerfile), the app builders, the [entrypoint](../base/entrypoint.sh), the [snapshot script](../base/snapshot.sh) and the [Compose services](../base/compose.yaml) for the database, Redis, Nextcloud and Keycloak. |
| `demos/<demo>/` | What makes a demo: `apps.env` (apps and pins), `compose.yaml` (services, ports, profiles), `snapshot/` (seed and hooks), `image/` (files the image carries), `keycloak/realm.json` (users), `smoke.sh` and a README. |
| [`.github/compdiff/`](../.github/compdiff) | The boards each demo is measured against, the accounts compdiff logs in with, and the baselines. |
| [`.github/workflows/image.yml`](../.github/workflows/image.yml) | Publishes one demo's images. It runs only when started by hand. |
| `out/<demo>/` | The snapshot a build writes. Not in git. |

## Why a demo starts in seconds

Installing Nextcloud, enabling a dozen apps and loading a demo story takes many minutes; with the apps built from source, a whole demo build took 28 to 88 minutes here. The demos do that once, when the images are built, not when you start them.

[`base/snapshot.sh`](../base/snapshot.sh) builds the `apps` stage of the Dockerfile: Nextcloud with every app of the demo in place, nothing installed. It starts that image next to an empty PostgreSQL, sharing its network namespace, installs Nextcloud and runs the demo's `snapshot/seed.sh` inside it. The seed enables the apps, sets the thematiq token set, loads the example set and the Launchpad boards. Hooks in `snapshot/hooks.sh` run on the host before and after the seed; Zuiddrecht's start OpenProject next to Nextcloud, fill it and link the two.

The result goes to `out/<demo>/`: the database as an SQL dump, and Nextcloud's `config.php`, data directory and `.htaccess`. None of it depends on the processor, so one snapshot serves amd64 and arm64.

Then two images are built from it:

- `ghcr.io/conductionnl/workspace-demo-<demo>-db` is PostgreSQL 17 with the dump already restored, in a data directory outside the image's volume. A new container starts on it at once.
- `ghcr.io/conductionnl/workspace-demo-<demo>` is the official Nextcloud image with the apps, the config and the data directory. Nextcloud is served from `/usr/src/nextcloud`, so nothing is copied into a volume at start.

That is one image pair per demo. Every container starts from the same installed state, and `down` followed by `up` gives a clean demo again.

## Apps and pins

Each demo lists its apps in `demos/<demo>/apps.env`:

- `CONDUCTION_APPS`: the ConductionNL apps. `<APP>_VERSION` is a release package. A non-empty `<APP>_REF` builds that commit or branch from source instead, the way the app's release workflow does: `npm ci`, `npm run build`, `composer install --no-dev` and the same file selection ([`base/build-app.sh`](../base/build-app.sh)). That puts a merged change in the demo before the app's next release.
- `RELEASE_APPS` and `RELEASE_URLS`: other Nextcloud apps, from their GitHub releases.
- `APPSTORE_APPS`: apps from the Nextcloud app store, at their newest release for this Nextcloud ([`base/appstore-apps.sh`](../base/appstore-apps.sh)). The KVK demo takes Mail, Talk and Contacts this way.
- `REQUIRED_FILES`: files the seed needs. The build stops when one is missing.

The ConductionNL apps are built in one step, one app at a time, in the `build` stage. A pin change rebuilds them all.

## The first start of a container

The images are the same for everyone, so the [entrypoint](../base/entrypoint.sh) gives each new container what must not be shared, once:

1. Nextcloud's `secret` and `passwordsalt`, random, in `config/secret.config.php`.
2. The admin password and the demo password from the environment, when they differ from the defaults.
3. The language: when `DEMO_LANGUAGE` differs from the language the snapshot was seeded in, it becomes the default, and accounts that carry the snapshot's language follow it.
4. Keycloak as the OpenID Connect provider (`user_oidc`). This happens here and not in the snapshot, because user_oidc encrypts the client secret with the instance secret, which is new in every container.
5. The demo's own first start, when it has one. Zuiddrecht's [`first-start.php`](../demos/zuiddrecht/image/first-start.php) points Nextcloud and OpenProject at each other's address when you changed a port or a domain, moves the work package dates to today, and sets the OpenProject passwords.

Values encrypted with the instance secret would be unreadable in a new container, so the snapshot drops them: the Web Push keys, OpenRegister's tenant keys and audit chain boundary, and dossiq's two development API consumers. The snapshot script stops when the dump still holds an encrypted value.

Keycloak imports the demo's `keycloak/realm.json` at every start. The realm holds the same users as the demo, with the demo password, and a client for Nextcloud whose address and secret come from the environment.

Some values are the same in every copy of an image: Nextcloud's `instanceid`, the database passwords, Zuiddrecht's OAuth keys between Nextcloud and OpenProject, and the tokens that connect its demo users to OpenProject. The databases are only reachable inside the demo's Docker network. Use the demos for demonstrations, not for real data.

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
- **No mail server.** Zuiddrecht and KVK have the Nextcloud Mail app, but no mailboxes: a user adds their own account.
- **Fixed ports in La Frankendesk's optional parts.** OpenProject, XWiki, Element, Synapse and Docs run on 8703 to 8707, because the Keycloak clients and the Matrix configuration name those addresses.
- **XWiki needs internet on its first start.** It downloads its standard flavor and the OpenID Connect extension, then restarts once.
- **Docs keeps its signing keys in a volume**, `docs-keys`. `./demo down frankendesk` keeps it; `./demo down frankendesk -v` removes it.
- **Large images.** Every demo image carries a complete Nextcloud with its apps: 3 to 5 GB each, see [SETUPS.md](SETUPS.md#what-it-costs).
