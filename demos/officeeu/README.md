# Office EU

Office EU hosts Nextcloud for small businesses and single users. This demo is the environment its customers work in: Nextcloud in the officeeu house style, with Launchpad as the start app, Mail and Pipelinq, and the Euro-Office suite always on. It is the office suite demo.

*Office EU host Nextcloud voor het mkb en voor particulieren. Deze demo is de omgeving waarin hun klanten werken: Launchpad is de startapp, Mail en Pipelinq horen erbij en Euro-Office staat altijd aan.*

## Install

You need Docker with Compose v2, about 16 GB of RAM free and 20 GB of disk. The demo's own port and, for Office EU, ports 8090 (Euro-Office) must be free. No node, composer or app build runs on your machine: the demo starts from published images.

```bash
git clone https://github.com/ConductionNL/workspace-demo && cd workspace-demo
./demo up officeeu --wait     # pulls the images, starts the demo and the shared Euro-Office and GreenMail
./demo check officeeu         # optional: the smoke test
```

Open http://localhost:8820 and sign in with an account from this README. `./demo reset officeeu` gives you a clean demo. Installs pull `latest`; `TAG=sha-<commit> ./demo up officeeu` starts one exact build.

Troubleshooting: when the shared mail is not up after a restart, run `./demo infra up`. When a port is taken, stop what uses it.

*Nederlands: je hebt Docker met Compose v2, ongeveer 16 GB vrij RAM en 20 GB schijfruimte nodig. Clone de repository, draai `./demo up officeeu --wait` en open http://localhost:8820. Er wordt niets gebouwd op je machine. Opnieuw beginnen kan met `./demo reset officeeu`. Staat de gedeelde mail niet aan na een herstart, draai dan `./demo infra up`.*

```bash
./demo up officeeu        # http://localhost:8820, also starts the shared Euro-Office
./demo check officeeu
```

Euro-Office is the one all demos share (`base/shared`, <http://localhost:8090>), and `./demo up officeeu` starts it. Documents in Files open in its editor in the browser.

## Start page

After sign-in each customer lands on its own start page in Launchpad, after board officeeu/LpWorkspace: **Thuis** for the Peeters household, **Vandaag bij Lindt** for the office. It has tiles for a new document, spreadsheet or presentation, your files, shared with me, favourites, recent work and the calendar. Launchpad's `officeeu-boards` seed builds it (launchpad#4398). Launchpad is always the start app; an image whose Launchpad lacks that seed shows Launchpad's default page. Nextcloud's Dashboard app is off.

The top bar pins Launchpad, Bestanden, Office, E-mail and Pipelinq; Thematiq shows at most five pins, so Agenda sits in the apps menu. Every account has a Mail account on the shared GreenMail (`mail-domains`, mailboxes in `mail/`). Pipelinq holds the Lindt office's customers and requests from its `officeeu` example set. Pipelinq shows them only to its group `sales`, so Team klantsucces (Youssef, Lena and Sanne) is in that group.

Accounts and the story per person: [use-cases/officeeu.md](../../use-cases/officeeu.md).

## People

Every account has the password `OfficeEU-demo-2026!`, which is public. Mail addresses use the demo's own domain, `officeeu.demo.example`. All people and companies are made up.

There are two example customers on the one server. Each customer has a group of its own, and sharing stays inside a customer's groups, so the customers do not find each other. The `admin` account is Office EU's own: the operator view.

**A single user: Anouk Peeters, zelfstandig fotograaf in Utrecht.** Her partner Joris is on the same household subscription.

| Login | Name | Group |
|---|---|---|
| `anouk.peeters` | Anouk Peeters | Huishouden Peeters |
| `joris.peeters` | Joris Peeters | Huishouden Peeters |

**A small business: Architectenbureau Lindt**, five people in two teams. Eva Horváth manages the office's accounts as group admin of its groups, not as administrator of the server.

| Login | Name | Groups |
|---|---|---|
| `youssef.achahbar` | Youssef Achahbar | Architectenbureau Lindt, Team klantsucces (owns the project folders) |
| `lena.bakker` | Lena Bakker | Architectenbureau Lindt, Team klantsucces |
| `sanne.devries` | Sanne de Vries | Architectenbureau Lindt, Team klantsucces |
| `milan.kovac` | Milan Kovač | Architectenbureau Lindt, Team financiën |
| `eva.horvath` | Eva Horváth | Architectenbureau Lindt, Team financiën, group admin |

## Files

`snapshot/files/<login>/` is that account's home, and `snapshot/seed.sh` uploads it over WebDAV. An older copy at the same path under `snapshot/files-versions/<login>/` is uploaded first, so that file has a version history.

Anouk:

- Foto's: the shoot for Bakkerij Mol (starred) and a Portfolio, shared on a public link;
- Administratie: an Offerte Bakkerij Mol (docx, with an older version), an Urenregistratie 2026 (xlsx) and a Factuur (pdf);
- Familie, shared with Joris: a Vakantie Texel budget (xlsx) and a Boodschappenlijst (md);
- three appointments in her calendar, two to thirteen days after the snapshot.

Architectenbureau Lindt. Youssef's folder **Architectenbureau Lindt** holds the office's move to Office EU, and is what the officeeu Files boards draw (FilesList, FilesDetails, FilesSharing):

- the folders 01 Offerte, 02 Contract, 03 Migratie and Tekeningen (starred);
- a Migratieplan (docx, with an older version), a Gebruikersoverzicht (xlsx), a Kick-off presentatie (pptx), a Verwerkersovereenkomst (pdf), Notities kick-off (md) and the Logo Lindt (png).

Sharing: 03 Migratie is shared with Team klantsucces, and 02 Contract and the Gebruikersoverzicht with Sanne. Lena has the whole folder, so she can edit the Migratieplan.

The folder **Projecten** is shared with the whole office: 2026-031 Woonhuis Vermeer (a Programma van eisen with an older version, a Kostenraming and a Planning) and 2026-027 Kantoor Havenkwartier. Youssef's calendar has the site visit and a building meeting.

The teams use ordinary shared folders, because groupfolders is not in the central image.
