# Gemeente Zuiddrecht, Woo portal

The Zuiddrecht municipality with its Woo publications in OpenCatalogi, and PortalIQ to build a public Woo portal on them from an empty page.

Details of the build: [demos/woo/README.md](../demos/woo/README.md).

## Start

```bash
./demo up woo
```

- URL: <http://localhost:8790>
- Keycloak: <http://localhost:8792>.
- House style: `zuiddrecht`. Start page: Launchpad.

## Accounts

Password for every member of staff: `Zuiddrecht-demo-2026!`

| User | Name | Role | For |
|---|---|---|---|
| `ilse.brouwer` | Ilse Brouwer | Web editor, communications team | Builds and publishes the portal pages in PortalIQ |
| `pieter` | Pieter Jansen | Woo coordinator | Reads and publishes Woo publications in OpenCatalogi |
| `admin` | Administrator | Admin | Password `admin`. Everything, PortalIQ's settings included |

## Use cases

1. **Build the portal.** Log in as `ilse.brouwer`. PortalIQ starts without a portal. Place blocks from the widget picker on the grid, among them OpenCatalogi's search and publication blocks, and publish the page.
2. **Publish a Woo document.** Log in as `pieter`. OpenCatalogi holds seventeen Woo publications with their PDFs in eleven categories. Open one and publish it.
