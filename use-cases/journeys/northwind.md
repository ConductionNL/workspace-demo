# Northwind journeys

Two people, two halves of one story: a customer mail becomes work in OpenProject and Deck. Follow both and you show the demo of the Nextcloud and OpenProject film without help. Start the demo first, as in [the Northwind use cases](../northwind.md): `./demo up northwind`, then open <http://localhost:8800>. Every account's password is `Northwind-demo-2026!`. OpenProject has its own sign-in: use the same name and password there, because signing in to Nextcloud does not sign you in to OpenProject.

*Nederlands: twee mensen, twee helften van één verhaal: een mail van een klant wordt werk in OpenProject en Deck. Start eerst de demo met `./demo up northwind` en open <http://localhost:8800>. Het wachtwoord is voor elk account `Northwind-demo-2026!`. OpenProject heeft een eigen inlog: gebruik daar dezelfde naam en hetzelfde wachtwoord, want inloggen op Nextcloud logt je niet in op OpenProject.*

The stage shows the screens that link Mail, Deck and OpenProject, which today's software does not have yet. Every state on the stage is reached by a click on a real control. Its OpenProject screens are drawn, not a running OpenProject.

**Coming:** the demo does not run a real OpenProject yet. Once it does (workspace-demo#405), each journey gets its OpenProject steps: the work package #58412 opened in OpenProject itself, with its Nextcloud files and the Deck card next to it. Until then, only the Nextcloud steps below are real.

*Nederlands: nog niet beschikbaar. De demo draait nog geen echte OpenProject. De OpenProject-schermen op het podium zijn getekend. De stappen in OpenProject zelf komen erbij zodra workspace-demo#405 klaar is.*

The screenshots come from the Image workflow (`.github/screenshots/take.sh`, steps in `.github/screenshots/journeys/northwind.tsv`).

## Olivia Brandt: from a customer mail to a task

Olivia is the delivery lead. Her goal: turn the ministry's request in a mail thread into a task the team can pick up.

1. **Open the stage as Olivia: <http://localhost:8800/stage/?as=olivia>.** Her dashboard opens. Click through it in order: the inbox, the thread *Rollout plan phase 2, Voorbeeldzaken*, the link to work package #58412, the Deck card made from the mail, and Deck.
   ![The stage, Olivia's dashboard](../../docs/journeys/northwind/olivia-1.png)
2. **Log in to Nextcloud as `olivia.brandt` and open Mail.** The same thread is real here: six messages between Bas Hendriks of the ministry, Olivia and Tom.
   ![Olivia's inbox](../../docs/journeys/northwind/olivia-2.png)
3. **Open Deck, board *Northwind rollout Voorbeeldzaken*.** The board is shared with Tom and holds the cards for the rollout. Olivia's goal is reached: the request is now work on a board the team shares.
   ![The Deck board](../../docs/journeys/northwind/olivia-3.png)

## Tom Achterberg: the work package and the board agree

Tom is the integration engineer. His goal: see the work in OpenProject and in Deck as one, so nothing is planned twice.

1. **Open the stage as Tom: <http://localhost:8800/stage/?as=tom>.** Click through the drawn OpenProject work packages, #58412 with its Nextcloud group, Deck, and #58412 again with the move in it.
   ![The stage, Tom's work packages](../../docs/journeys/northwind/tom-1.png)
2. **Log in to Nextcloud as `tom.achterberg` and open Deck.** Olivia's board is shared with him, so the card he moves is the one she made. Tom's goal is reached.
   ![Tom's view of the shared Deck board](../../docs/journeys/northwind/tom-2.png)
