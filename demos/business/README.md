# Zuidwaard Installatietechniek

The workplace and customers' portal of Zuidwaard Installatietechniek B.V., an installer of heat pumps and solar panels with a maintenance service, in the Zuiddrecht region. The company does not exist. Customers, leads and quotes, invoices and payments, staff and leave, and the field planning are filled in, in the company's own house style.

```bash
./demo up business
```

Open <http://localhost:8770> and log in with password `Zuidwaard-demo-2026!`, for example as:

| User | Who | Starts on |
|---|---|---|
| `marloes.verbrugge` | Marloes Verbrugge, owner | the pipeline, announcements and the team |
| `ilse.dewit` | Ilse de Wit, planner | this week's field jobs and crews |
| `youssef.haddaoui` | Youssef Haddaoui, service technician | his jobs and maintenance visits |
| `femke.stam` | Femke Stam, finance | receivables and the payment run |

Mijn Zuidwaard, the customers' portal, is at <http://localhost:8770/index.php/apps/portaliq/site?portal=mijn-zuidwaard>. Sign in as the customer Wilma Brands with one click, or follow a job without signing in: job `ZI-2026-0917` with postcode `2999 DA`. Keycloak runs on <http://localhost:8772>.

## What is in it

- **pipelinq**: customers, leads, quotes and tasks.
- **shillinq**: sales invoices, purchase orders, a supplier invoice and the payment run.
- **humaniq**: staff, units, contracts, leave and certificates.
- **planninq**: field jobs, crews and the maintenance round.
- **PortalIQ**: Mijn Zuidwaard, where Wilma Brands follows her heat pump project and invoices.
- **launchpad**: start pages for owner, sales, planner, technician and finance, in Dutch and English.
- **thematiq** with the `zuidwaard` token set: the company's house style.

All names and data are made up.
