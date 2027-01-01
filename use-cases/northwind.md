# Northwind

The company of the Nextcloud and OpenProject film. This setup is a film set: its start app is Files, and its stage serves the screens that today's software does not have.

Details of the build: [demos/northwind/README.md](../demos/northwind/README.md).

## Start

```bash
./demo up northwind
```

- URL: <http://localhost:8800>
- Keycloak: <http://localhost:8802> (realm `northwind`). Stage: <http://localhost:8800/stage/?as=olivia> and `?as=tom`.
- House style: `conduction-new`.

## Accounts

Password for every account: `Northwind-demo-2026!`

| User | Name | Role |
|---|---|---|
| `olivia.brandt` | Olivia Brandt | Delivery lead |
| `tom.achterberg` | Tom Achterberg | Integration engineer |
| `priya.raman` | Priya Raman | Developer |

## Use cases

Step-by-step journeys with screenshots, one per person: [journeys/northwind.md](journeys/northwind.md).

1. **Olivia's half.** Open the stage as Olivia: the dashboard, the inbox, the thread *Rollout plan phase 2, Voorbeeldzaken*, the link to #58412, the Deck card from the mail, and Deck.
2. **Tom's half.** Open the stage as Tom: OpenProject's work packages, #58412 with its Nextcloud group, Deck, and #58412 again with the move in it.
3. **The real screens.** Log in to Nextcloud as `olivia.brandt` for Mail and the Deck board *Northwind rollout Voorbeeldzaken*, shared with Tom.
4. **The real OpenProject.** Open <http://localhost:8804> as `tom.achterberg`: the project *Northwind rollout Voorbeeldzaken* holds #58412 and the other work packages of the stage, in the look of the Nextcloud side. Its status board, calendar, rollout review meeting, wiki plan and time entries are filled in too. The Nextcloud group on the work package is still a design, so it stays on the stage.
