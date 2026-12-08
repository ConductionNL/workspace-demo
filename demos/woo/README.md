# Woo

Gemeente Zuiddrecht with its Woo publications, and PortalIQ to put them on a public portal. The municipality does not exist. Its publications are made up and come with their PDFs.

The Wet open overheid (Woo) asks a government body to publish its decisions, letters and reports. This demo shows the last step: a communications officer builds a public Woo portal from an empty page, in PortalIQ's page editor, and a resident finds a decision on it.

```bash
./demo up woo
```

Open <http://localhost:8790> and log in as `ilse.brouwer` with password `Zuiddrecht-demo-2026!`. Keycloak is on <http://localhost:8792>.

## What is in it

- **Nextcloud 34**, the workplace itself, in thematiq's `zuiddrecht` house style.
- **[OpenCatalogi](https://github.com/ConductionNL/opencatalogi)** with the Zuiddrecht example set: seventeen Woo publications with their PDFs, in eleven Woo categories.
- **[PortalIQ](https://github.com/ConductionNL/portaliq)**, for public portals. It starts without a portal. The page editor places blocks from a widget picker on a grid, among them OpenCatalogi's search and publication blocks.
- **[OpenRegister](https://github.com/ConductionNL/openregister)**, **[dossiq](https://github.com/ConductionNL/dossiq)**, **[pipelinq](https://github.com/ConductionNL/pipelinq)** and **[Launchpad](https://github.com/ConductionNL/launchpad)**, as in the [Zuiddrecht demo](../zuiddrecht/README.md), with the same people and cases.
- **Calendar** and **Mail**, Nextcloud's own apps, and **[Keycloak](https://www.keycloak.org/)** for the login.

There is no OpenProject and no office suite: the Woo story does not need them.

## Log in

Every member of staff has the password `Zuiddrecht-demo-2026!`.

| User | Who | What you do |
|---|---|---|
| `ilse.brouwer` | Ilse Brouwer, web editor in the communications team | Builds and publishes the portal pages in PortalIQ |
| `pieter` | Pieter Jansen, Woo coordinator | Reads and publishes Woo publications in OpenCatalogi |
| `admin` | The administrator, password `admin` | Everything, PortalIQ's settings included |

The communications team (`zuiddrecht-communicatie`) is PortalIQ's editor group: its members write pages, menus, media and shared blocks.

## The movie

`./demo movie woo-portal` records Ilse building the portal "Woo-publicaties Zuiddrecht" and a resident searching it. See [docs/MOVIES.md](../../docs/MOVIES.md).
