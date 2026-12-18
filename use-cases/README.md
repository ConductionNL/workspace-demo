# Use cases

One page per brand: who the organisation is, how to start its demo, the accounts to log in with, and the story each account tells.

> **Local demo accounts only.** Every password on these pages is set by the demo seeds and exists only in the demo you start on your own machine with `./demo up <setup>`. None of them opens a hosted environment. Every person, company and mail address is made up.

| Setup | Brand | Start | Port | Page |
|---|---|---|---|---|
| `conduction` | Conduction | `./demo up conduction` | 8810 | [conduction.md](conduction.md) |
| `officeeu` | Office EU | `./demo up officeeu` | 8820 | [officeeu.md](officeeu.md) |
| `municipality` | Gemeente Zuiddrecht | `./demo up municipality` | 8080 | [municipality.md](municipality.md) |
| `ministry` | Ministerie van Voorbeeldzaken | `./demo up ministry` | 8780 | [ministry.md](ministry.md) |
| `education` | Zuiddrecht College | `./demo up education` | 8760 | [education.md](education.md) |
| `public-body` | KVK | `./demo up public-body` | 8750 | [public-body.md](public-body.md) |
| `business` | Zuidwaard Installatietechniek | `./demo up business` | 8770 | [business.md](business.md) |
| `woo` | Gemeente Zuiddrecht, Woo portal | `./demo up woo` | 8790 | [woo.md](woo.md) |
| `northwind` | Northwind | `./demo up northwind` | 8800 | [northwind.md](northwind.md) |
| `frankendesk` | La Frankendesk | `./demo up frankendesk` | 8700 | [frankendesk.md](frankendesk.md) |

Every setup opens on Launchpad. Nextcloud's own Dashboard app stays enabled behind it (Launchpad reads its widget cards from it) but is never pinned and stays out of the menu. Northwind is a film set and opens on Files.

Each page links back to the setup's README for the build details. Port numbers are the defaults; `demos/<setup>/.env` changes them.

The ports and passwords on these pages are the defaults in each setup's `compose.yaml` and seed. `./demo check <setup>` proves the accounts log in.
