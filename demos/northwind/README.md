# Northwind

The workplace of Northwind, a small company that rolls out Nextcloud and OpenProject for public organisations and runs its own projects in OpenProject next to Nextcloud Mail and Deck. The company does not exist. It is the setting of the Nextcloud and OpenProject film (`movies/op-connect`, designed in design-system `preview/films/op-connect/`); its customer is the Ministerie van Voorbeeldzaken of the ministry demo.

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

## What is in it

- **Mail**, on the demo's mail server: Olivia's inbox holds the thread *Rollout plan phase 2, Voorbeeldzaken*, six messages between Bas Hendriks (the ministry), Olivia and Tom, and three other conversations.
- **Deck**: Olivia's board *Northwind rollout Voorbeeldzaken*, shared with Tom, with the lists To do, Doing and Done and five cards (`snapshot/deck.php`).
- **Calendar** and **Contacts**, and **thematiq** in the Conduction look under Northwind's name.
- **The stage** at <http://localhost:8800/stage/?as=olivia> and `?as=tom`: the film's screens that today's software does not have, see below.

## The stage

The film plays as if Mail, Deck and OpenProject were linked. Today they are not, so the screens of that link are design-system boards: the October boards (`Ml*`, `Wp*`, `Op*`, `TbShell`) and the two drawn for the film (`MlDeckCardFromMail`, `OpWorkPackageNextcloud`), in the demo look (cards and panels square, buttons and fields 4 px). `image/stage/` serves them as one clickable page:

- every state is a board in its own frame, preloaded and filled with this demo's seed (the thread, #58412, the card), so a click shows the next state at once: no reload, no loading, the same 1440 x 900 frame and the same pointer;
- every state is reached by a click on a real control of the board: a widget link, a list row, a button, a menu item, the apps menu, or a drag in Deck;
- `?as=olivia` is Olivia's half (dashboard, inbox, the thread, the link to #58412, the Deck card from the mail, Deck), `?as=tom` Tom's (OpenProject's work packages, #58412 with its Nextcloud group, Deck, #58412 again with the move in it).

The boards are copied at one design-system commit (`image/stage/ds/REF`) by `stage-boards.sh`; run it again with a newer design-system checkout to move the stage. `window.stage.state` names the state on screen and `window.stage.ready()` says when every frame is filled; each state's frame is `iframe[data-state="<name>"]`.

All names and data are made up.
