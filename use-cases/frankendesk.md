# La Frankendesk

One Nextcloud in the design language of France's La Suite numérique, with the parts Germany's openDesk uses around it. It works for the Joint Office for Shared Workplaces, which does not exist.

Details of the build: [demos/frankendesk/README.md](../demos/frankendesk/README.md).

## Start

```bash
./demo up frankendesk
```

- URL: <http://localhost:8700>
- All parts: `./demo up frankendesk --with office,chat,wiki,projects,docs`
- Keycloak: <http://localhost:8702>.
- House style: `frankendesk`. Start page: Launchpad.

## Accounts

Password for every user: `Frankendesk-demo-2026!`. `admin` has password `admin`. Sign in with your account (through Keycloak) or with user name and password.

| User | Name | Role |
|---|---|---|
| `ines` | Inês Carvalho | Digital policy unit. She has the most dashboards and lands on Today |
| `lukas` | Lukas Novák | Digital policy unit |
| `aoife` | Aoife Byrne | Digital policy unit |
| `matteo` | Matteo Ferrante | Digital policy unit |
| `zofia` | Zofia Kowalczyk | Sees the management view |
| `anneli` | Anneli Koskinen | Team lead, lands on My team |
| `sanna` | Sanna Virtanen | Communications, edits the intranet |
| `operator` | Workplace administrator | Administration |
| `newcomer` | Elif Aydın | A new colleague on her first visit |

## Portal

Mijn Lindenmark, the citizen portal of the Ministerie van Burgerzaken en Binnenland of the Republic of Lindenmark: <http://localhost:8700/index.php/apps/portaliq/site?portal=mijn-lindenmark>. Sign in as Noor Lindqvist with one click.

## Use cases

1. **Today.** Log in as `ines`. Launchpad opens on Today.
2. **My team.** Log in as `anneli` for the team lead's page.
3. **Management.** Log in as `zofia` for the management view.
4. **The intranet.** Log in as `sanna`, who edits the intranet.
5. **A first visit.** Log in as `newcomer`.
6. **A citizen.** Open Mijn Lindenmark and follow Noor Lindqvist's move and her daughter's passport.
