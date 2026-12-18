# Ministerie van Voorbeeldzaken

A ministry that does not exist, with its own people and cases: policy notes, Kamervragen, Woo requests and subsidies. Starts in Dutch and English.

Details of the build: [demos/ministry/README.md](../demos/ministry/README.md).

## Start

```bash
./demo up 8780
```

- URL: <http://localhost:>
- Keycloak: <http://localhost:8782>. Stage for the film: <http://localhost:8780/stage/?as=wouter> and `?as=jesse`.
- House style: `rijkshuisstijl`. Start page: Launchpad.

## Accounts

Password for every account: `Voorbeeldzaken-demo-2026!`

| User | Name | Role | For |
|---|---|---|---|
| `wouter.dijkstra` | Wouter Dijkstra | Policy | His Vandaag with the Wdto policy note |
| `femke.dewit` | Femke de Wit | Woo | The Woo requests, Esther van Dam's among them |
| `hans.koster` | Hans Koster | Team lead | Mijn team with his sign-offs (Te paraferen) |
| `jesse` | Jesse Kramer | Film character | Made by the Deck seed for the film (`snapshot/op-connect-deck.php`); the password is set there |

The portal MijnOverheid (voorbeeld) is at <http://localhost:8780/index.php/apps/portaliq/site?portal=mijnoverheid-voorbeeld>. Sign in as Esther van Dam with one click.

## Use cases

1. **A policy note.** Log in as `wouter.dijkstra`. Launchpad opens on his Vandaag, which carries the Wdto policy note. Its approval route runs from legal advice to Hans Koster's decision.
2. **A sign-off.** Log in as `hans.koster`. The note waits under Te paraferen in Mijn team.
3. **A Woo request.** Log in as `femke.dewit` for the Woo requests, Esther van Dam's among them. In MijnOverheid (voorbeeld) Esther follows her own request.
4. **The film.** Open the stage as Wouter: the dashboard, Mail, the link and the Deck card.
