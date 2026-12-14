# Ministerie van Voorbeeldzaken

The workplace and citizens' portal of the Ministerie van Voorbeeldzaken, a ministry that does not exist, in the Rijkshuisstijl. Woo requests, Kamervragen, subsidy decisions and policy notes are filled in, with relations, contacts and each person's agenda.

```bash
./demo up ministry                  # add --with office for Euro-Office
```

Open <http://localhost:8780> and log in with password `Voorbeeldzaken-demo-2026!`, for example as:

| User | Who | Starts on |
|---|---|---|
| `wouter.dijkstra` | Wouter Dijkstra, policy | his Vandaag with the Wdto policy note |
| `femke.dewit` | Femke de Wit, Woo | the Woo requests, Esther van Dam's among them |
| `hans.koster` | Hans Koster, team lead | Mijn team with his sign-offs (Te paraferen) |

MijnOverheid (voorbeeld), the citizens' portal, is at <http://localhost:8780/index.php/apps/portaliq/site?portal=mijnoverheid-voorbeeld>; sign in as Esther van Dam with one click and follow her Woo request. Keycloak runs on <http://localhost:8782>, the shared Euro-Office on <http://localhost:8090> with `--with office` (see base/shared).

## What is in it

- **dossiq**: Woo requests, Kamervragen, subsidy decisions and policy notes, with the 'Nota hoofdlijnen Wdto v3.docx' to open from its case.
- **pipelinq**: relations such as the Koepel Digitale Gemeenten, contacts and contact moments.
- **PortalIQ**: MijnOverheid (voorbeeld), with Esther van Dam's Woo request, its timeline and letters.
- **decidiq** with Deck and Tasks: the Wdto project board, and the route along which Wouter's policy note is approved, from legal advice to Hans Koster's decision.
- **launchpad**: Vandaag and Mijn team, as the Rijkshuisstijl boards draw them, in Dutch and English.
- **The Nextcloud and OpenProject film** (`movies/op-connect`): the thread *Implementatieplan Wdto, fase 2: deadline Kamer* in Wouter's mail folder Wdto / Kamer (six messages between Lieke Brouwer, the Kamer liaison, Wouter and Jesse Kramer), Jesse's Deck board *Implementatie Wdto* (`snapshot/op-connect-deck.php`, which also makes Jesse's account), and the stage below.
- **The stage** at <http://localhost:8780/stage/?as=wouter> and `?as=jesse` (add `&lang=nl` for the Dutch take): the film's screens that today's software does not have. Mail, Deck and OpenProject are not linked today, so those screens are design-system boards (`Ml*`, `Op*`, `TbShell`, and `MlDeckCardFromMail` and `OpWorkPackageNextcloud` drawn for the film) in the rijkshuisstijl and the rijk look (cards and panels square, buttons and fields 4 px), filled with the film's fixtures (design-system `preview/films/op-connect/story.js`), one preloaded frame per state, each reached by a click on a real control. `stage-boards.sh <design-system checkout>` copies them at one commit (`image/stage/ds/REF`).
- **thematiq** with the `rijkshuisstijl` set. `--style frankendesk` shows the same ministry in La Suite's design language.

All names and data are made up. The Rijksoverheid house style and logo belong to the Dutch central government, which allows their use only for work it commissions.
