# Zuidwaard Installatietechniek

An installer of heat pumps and solar panels in the Zuiddrecht region, with Mijn Zuidwaard for its customers. Dutch interface.

Details of the build: [demos/business/README.md](../demos/business/README.md).

## Start

```bash
./demo up business
```

- URL: <http://localhost:8770>
- Keycloak: <http://localhost:8772>.
- House style: `zuidwaard`. Start page: Launchpad.

## Accounts

Password for every account: `Zuidwaard-demo-2026!`

| User | Name | Role | Starts on |
|---|---|---|---|
| `marloes.verbrugge` | Marloes Verbrugge | Owner | The pipeline, announcements and the team |
| `ilse.dewit` | Ilse de Wit | Planner | This week's field jobs and crews |
| `youssef.haddaoui` | Youssef Haddaoui | Service technician | His jobs and maintenance visits |
| `femke.stam` | Femke Stam | Finance | Receivables and the payment run |

## Portal

Mijn Zuidwaard, the customers' portal: <http://localhost:8770/index.php/apps/portaliq/site?portal=mijn-zuidwaard>. Sign in as the customer Wilma Brands with one click, or follow a job without signing in: job `ZI-2026-0917` with postcode `2999 DA`.

## Use cases

1. **The owner.** Log in as `marloes.verbrugge`. Launchpad opens on the pipeline, announcements and the team.
2. **The planner.** Log in as `ilse.dewit` for this week's field jobs and crews.
3. **The technician.** Log in as `youssef.haddaoui` for his jobs and maintenance visits.
4. **Finance.** Log in as `femke.stam` for receivables and the payment run.
5. **A customer follows a job.** Open Mijn Zuidwaard and sign in as Wilma Brands, or look up job `ZI-2026-0917` with postcode `2999 DA`.
