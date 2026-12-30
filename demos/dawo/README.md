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
| Euro-Office | Documenten: the office suite all demos share (base/shared, port 8090). `./demo up dawo` starts it. |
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

## The day it shows

The start page follows Mohammed el Idrissi's day on board LpWorkspace. The first start moves the events to the day the demo starts.

- **Agenda:** Teamoverleg Burgerzaken at 09.30, Afstemming BRP-koppeling with Gemeente Westerbrug at 11.00, Balie loket 3 from 13.00 to 15.00 and an intake for a Woo request at 15.30. Lotte, Pieter and Fatima have their own appointments.
- **Mail:** four mails in Mohammed's inbox (two unread, from Lotte and from Kees Mulder of Westerbrug) and Anouk's absence notice in Lotte's.
- **Files:** the draft decision on Woo request Z-2026-0412, the work instruction for a move, the BRP test report, the folder Team Burgerzaken (shared with the team) and the counter roster Baliebezetting Q1.xlsx, shared by Lotte.

- **Zaken:** the seven cases of board DqCases on Mohammed's name, from Woo-verzoek Z-2026-0412 (term ends today) to Rijbewijs, verlenging Z-2026-0437, on dossiq's Woo-verzoek, Burgerzaken and Bezwaar case types (`snapshot/cases.json`). This needs a dossiq with `dossiq:demo:seed --file` (dossiq#11005); an older dossiq leaves Zaken empty.

## Not yet in it

The start page itself is launchpad's `dawo-boards` seed (launchpad#5277), loaded once a launchpad that ships it is in the image. Still to do in workspace-demo#436: a run on a runner and the comparison with the boards at 1440.
