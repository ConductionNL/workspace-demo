# Northwind

The workplace of Northwind, a small company that rolls out Nextcloud and OpenProject for public organisations and runs its own projects in OpenProject next to Nextcloud Mail and Deck. The company does not exist. It is the setting of the Nextcloud and OpenProject film (`movies/op-connect`, designed in design-system `preview/films/op-connect/`); its customer is the Ministerie van Voorbeeldzaken of the ministry demo.

## Install

You need Docker with Compose v2, about 18 GB of RAM free and 25 GB of disk. The demo's own ports must be free. No node, composer or app build runs on your machine: the demo starts from published images.

```bash
git clone https://github.com/ConductionNL/workspace-demo && cd workspace-demo
./demo up northwind --wait     # pulls the images, starts the demo
./demo check northwind         # optional: the smoke test
```

The OpenProject of the demo comes from a public image too (`ghcr.io/conductionnl/workspace-demo-northwind-openproject`), with its database installed, so nothing builds or installs for it either. Open the URL `./demo up` prints and sign in with an account from this README. `./demo reset northwind` gives you a clean demo. Installs pull the build pinned in `demos/northwind/compose.yaml`; `TAG=latest ./demo up northwind` starts the newest published build.

Troubleshooting: when the shared mail is not up after a restart, run `./demo infra up`. When a port is taken, stop what uses it.

*Nederlands: je hebt Docker met Compose v2, ongeveer 18 GB vrij RAM en 25 GB schijfruimte nodig. Clone de repository, draai `./demo up northwind --wait` en open de URL die `./demo up` toont. Er wordt niets gebouwd op je machine, ook niet voor OpenProject. Opnieuw beginnen kan met `./demo reset northwind`. Staat de gedeelde mail niet aan na een herstart, draai dan `./demo infra up`.*

```bash
./demo up northwind
```

Open <http://localhost:8800> and log in with password `Northwind-demo-2026!`, as:

| User | Who |
|---|---|
| `olivia.brandt` | Olivia Brandt, delivery lead |
| `tom.achterberg` | Tom Achterberg, integration engineer |
| `priya.raman` | Priya Raman, developer |

Keycloak runs on <http://localhost:8802> (realm `northwind`).

OpenProject runs on <http://localhost:8804>: OpenProject 17 with the [openproject-thematiq](https://github.com/ConductionNL/openproject-thematiq) plugin, in the token set `northwind` like the Nextcloud side (conduction-new with a white top bar). Its first start checks the database for three to four minutes before the page opens. The operator signs in as `admin` with the demo password. Olivia, Tom and Priya sign in to OpenProject with their own name and the demo password, as local OpenProject accounts. OpenProject's community edition has its own sign-in and offers no sign-in through Keycloak (that is an Enterprise feature), so signing in to Nextcloud does not sign you in to OpenProject. Set `OPENPROJECT_PORT` in `demos/northwind/.env` to move it. The OpenProject pages are measured against design-system's Op boards in the design system `northwind` (`.github/compdiff/northwind.tsv`): the Conduction tokens with the white top bar this demo wears, so OpenProject's bar stays on the theme's header colour.

*Nederlands: OpenProject draait op <http://localhost:8804>, met de plugin openproject-thematiq in dezelfde stijl als Nextcloud. De eerste start duurt drie tot vier minuten. De beheerder logt in als `admin` met het demowachtwoord. Olivia, Tom en Priya loggen in op OpenProject met hun eigen naam en het demowachtwoord, als lokale OpenProject-accounts. De community-editie van OpenProject heeft een eigen inlog zonder inloggen via Keycloak (dat is een Enterprise-functie), dus inloggen op Nextcloud logt je niet in op OpenProject.*

## What is in it

- **Mail**, on the demo's mail server: Olivia's inbox holds the thread *Rollout plan phase 2, Voorbeeldzaken*, six messages between Bas Hendriks (the ministry), Olivia and Tom, and three other conversations.
- **Deck**: Olivia's board *Northwind rollout Voorbeeldzaken*, shared with Tom, with the lists To do, Doing and Done and five cards (`snapshot/deck.php`).
- **Calendar** and **Contacts**, and **thematiq** in the Conduction look under Northwind's name.
- **OpenProject** on <http://localhost:8804>: the project *Northwind rollout Voorbeeldzaken* with the film's nine work packages and their ids (#58412 *Link Nextcloud project folders on rollout*, the epic #57990, #58390, #58231 and the others of the `OpWorkPackages` board), with their statuses, dates, estimates, version 16.5 and members. It also holds what the other `Op*` boards draw: the *Status board*, a calendar view, the rollout review of Thursday 15 October with its agenda and outcomes (and the weekly review a week later), the wiki page *Phase 2 rollout plan* with its three related pages, and 61 hours of time entries at an hourly rate of € 90. Bas Hendriks of the ministry is a reader of the project and a guest of the review. The team planner is not seeded: it needs OpenProject's Enterprise plan. Olivia, Tom and Priya sign in with their own login and the demo password. Sign-in through Keycloak is an Enterprise feature in OpenProject's community edition, so these are local OpenProject accounts (#403).
- **The stage** at <http://localhost:8800/stage/?as=olivia> and `?as=tom`: the film's screens that today's software does not have, see below.

## The stage

The film plays as if Mail, Deck and OpenProject were linked. Today they are not, so the screens of that link are design-system boards: the October boards (`Ml*`, `Wp*`, `Op*`, `TbShell`) and the two drawn for the film (`MlDeckCardFromMail`, `OpWorkPackageNextcloud`), in the demo look (cards and panels square, buttons and fields 4 px). `image/stage/` serves them as one clickable page:

- every state is a board in its own frame, preloaded and filled with this demo's seed (the thread, #58412, the card), so a click shows the next state at once: no reload, no loading, the same 1440 x 900 frame and the same pointer;
- every state is reached by a click on a real control of the board: a widget link, a list row, a button, a menu item, the apps menu, or a drag in Deck;
- `?as=olivia` is Olivia's half (dashboard, inbox, the thread, the link to #58412, the Deck card from the mail, Deck), `?as=tom` Tom's (OpenProject's work packages, #58412 with its Nextcloud group, Deck, #58412 again with the move in it).

A label at the bottom right says *Not built yet* (*Nog niet gebouwd* with `&lang=nl`) on every state that shows the link between Mail, Deck and OpenProject. The film records with `&film=1`, which leaves the label off. OpenProject's own Nextcloud file storage is not set up between the two containers yet: it needs one address for Nextcloud that both the browser and the OpenProject container reach, and a demo on `localhost` ports does not have one.

The boards are copied at one design-system commit (`image/stage/ds/REF`) by `stage-boards.sh`; run it again with a newer design-system checkout to move the stage. `window.stage.state` names the state on screen and `window.stage.ready()` says when every frame is filled; each state's frame is `iframe[data-state="<name>"]`.

All names and data are made up.
