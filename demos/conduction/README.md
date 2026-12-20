# Conduction

Conduction's own workplace and its two client portals, on one Nextcloud: the services team's start page with the client boards, the client tickets in pipelinq, and the portals Mijn Conduction and Mijn commonground.nu, where clients follow and answer their tickets. Conduction carries only its public name; every person, client and ticket is made up.

```bash
./demo build conduction   # no published image yet: builds and tags it local
./demo up conduction
```

Open <http://localhost:8810> and log in with password `Conduction-demo-2026!`. The setup starts in Dutch; `./demo reset conduction --lang en` starts it in English.

| User | Who | Where |
|---|---|---|
| `noor` | Noor de Vries, consultant, Team Dienstverlening (staff) | the workplace: <http://localhost:8810> |
| `fatima.elidrissi` | Fatima el Idrissi, Gemeente Zuiddrecht (client) | Mijn Conduction: <http://localhost:8810/index.php/apps/portaliq/site?portal=mijn-conduction> |
| `bram.koster` | Bram Koster, Veldhuis Engineering (client, MKB) | Mijn Conduction, same address |
| `sanne.devries.nw` | Sanne de Vries, Gemeente Noorderwaard (client) | Mijn commonground.nu: <http://127.0.0.1:8810/index.php/apps/portaliq/site?portal=mijn-commonground> |

Jules Bakker (`jules`), Sam Pieters (`sam`), Fenna Smit (`fenna`) and Joris Bakker (`joris`) are staff as well.

A client's portal session belongs to one host, so each portal has its own: Mijn Conduction on `localhost`, Mijn commonground.nu on `127.0.0.1`. On cloud.conduction.nl they are mijn.conduction.nl and mijn.commonground.nu; see portaliq's docs/operations/two-client-portals-on-one-instance.md. Sign in as staff and as a client in two browsers (or a private window), since the workplace and Mijn Conduction share `localhost`.

Accounts and the use cases per person: [use-cases/conduction.md](../../use-cases/conduction.md).

## Click path

1. **Staff.** Log in as `noor`. Launchpad opens; choose Klanttickets and open ticket `T-2026-0871`.
2. **Client Fatima.** In another browser open Mijn Conduction, log in as `fatima.elidrissi`, go to Tickets, open `T-2026-0871` and send a reply.
3. **Staff sees the reply.** Back as `noor`, reload `T-2026-0871`: Fatima's reply is on the ticket.
4. **Client Bram.** Log in to Mijn Conduction as `bram.koster`: the overview of a small business client (MKB).
5. **Sanne on Mijn commonground.nu.** Open <http://127.0.0.1:8810/index.php/apps/portaliq/site?portal=mijn-commonground> and log in as `sanne.devries.nw`: the same client list, in the commonground house style.

## What is in it

- **OpenRegister** example set `conduction`: the services team and the client accounts.
- **pipelinq**, same set: clients, contacts, tickets (among them `T-2026-0871`), contracts, SLA policies and leads.
- **stackiq**, same set: the client environments, their checks and back-ups. The seed turns the back-up check of Gemeente Zuiddrecht into a warning, so the widget Omgevingen met storing on the start page shows one environment. It also saves the admin setting environment staff groups (`conduction-dienstverlening`), because stackiq keeps its environment schemas administrators-only until it is saved; without it Noor sees 0 on the Omgevingen KPIs.
- **shillinq**, same set: the monthly invoices of the contract clients. The seed links each shillinq customer to the pipelinq client of the same name (`externalReference`), so Mijn Conduction's figure Facturen shows what the client still owes.
- **launchpad**: template `conduction` for group Team Dienstverlening (`conduction-dienstverlening`) and the seed `conduction-boards`; launchpad is the start page.
- **PortalIQ**: sites `mijn-conduction` and `mijn-commonground`. A client account is linked to its pipelinq contact by its verified e-mail address. Mijn commonground.nu keeps its own `commonground` set whatever style the workplace wears ([portal-sets](portal-sets)); `./demo check conduction` fails when a portal does not wear its set.
- **thematiq** with the `conduction-new` token set: cobalt workplace bar and sidebar rail.
- **Talk, Notes, Tables, Deck, Calendar and Contacts**, the apps people use every day, so thematiq's core-apps check has something to open. Noor has a conversation `core-apps check` with Jules and Sam (a bulleted list, a numbered list, a code block, a quote and a link), a note, a table with rows, a Deck board, a Files folder and a contact of that name. Run the check from a thematiq checkout: `npm run test:core-apps -- --base-url http://localhost:8810 --set conduction-new` (user `noor`, see thematiq's README).

keepiq's credential handover is off: the credentials pages show their 'not available yet' state.

## Measure it

`./demo measure conduction ../design-system` measures the conduction and commonground boards with compdiff (`.github/compdiff/conduction.tsv`, accounts in `conduction.env`). The Mijn commonground.nu rows run on `127.0.0.1`, the rest on `localhost`, both on the demo's port. Every account sees no donation request: pipelinq's support note counts as seen.
