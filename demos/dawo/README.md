# DAWO

DAWO is the Nextcloud workspace that commonground.nu offers a municipality or another public body. This demo is that workspace for the made-up Gemeente Noorderwaard, team Burgerzaken, in the Common Ground house style. It follows the boards in design-system `screens-src/commonground` (LpWorkspace, AppMenu, Header, DqCases). It is a workspace only: no public site and no portal. The mark is "powered by Conduction"; no hosting or operations partner is named.

*DAWO is de Nextcloud-werkplek die commonground.nu een gemeente aanbiedt. Deze demo is die werkplek voor de verzonnen Gemeente Noorderwaard, team Burgerzaken, in de huisstijl van Common Ground. Alleen de werkplek: geen website en geen portaal.*

## Install

You need Docker with Compose v2, about 8 GB of RAM free and 15 GB of disk, and port 8830 free. No image is published yet, so build it once:

```bash
git clone https://github.com/ConductionNL/workspace-demo && cd workspace-demo
./demo build dawo
./demo up dawo --wait
./demo check dawo         # optional: the smoke test
```

Open http://localhost:8830 and sign in with an account below. `./demo reset dawo` gives you a clean demo.

## What is in it

| Part | What it does |
|---|---|
| [thematiq](https://github.com/ConductionNL/thematiq) | The `commonground` token set over every page. The brand is VNG's (a restricted set); the seed confirms it as an administrator would. |
| [Launchpad](https://github.com/ConductionNL/launchpad) | The start page, after board LpWorkspace. |
| Files, Mail, Calendar, Contacts, Talk | Bestanden, Mail, Agenda, Contacten and Vergaderen in the app menu. |
| [OpenRegister](https://github.com/ConductionNL/openregister) and [dossiq](https://github.com/ConductionNL/dossiq) | Zaken: the cases of team Burgerzaken, after board DqCases. |

The top bar pins Start, Bestanden, Mail, Agenda and Zaken, as board Header draws it.

## People

Every account has the password `DAWO-demo-2026!`, which is public. Mail addresses use the demo's own domain, `dawo.demo.example`. All people and organisations are made up.

| Account | Name | Role |
|---|---|---|
| `mohammed.elidrissi` | Mohammed el Idrissi | Burgerzaken, the employee the boards follow |
| `lotte.jansen` | Lotte Jansen | team leader |
| `pieter.vandam` | Pieter van Dam | front desk, counter 1 |
| `fatima.yilmaz` | Fatima Yilmaz | BRP and moves |
| `anouk.degroot` | Anouk de Groot | Woo and objections |

## Not yet in it

The boards also show a start page with today's cases, agenda and mail, seeded cases (Z-2026-0412 and others), recent files and the Documenten app (Euro-Office). Those come in the next part of workspace-demo#436.
