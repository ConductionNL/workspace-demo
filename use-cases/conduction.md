# Conduction

Conduction's own services team and its two client portals, on one Nextcloud. The services team works from Launchpad with the client boards and the tickets in Pipelinq. Clients follow and answer their tickets in Mijn Conduction and Mijn commonground.nu. Only the public name is real; every person, client and ticket is made up.

Details of the build: [demos/conduction/README.md](../demos/conduction/README.md).

## Start

```bash
./demo build conduction   # no published image yet: builds and tags it locally
./demo up conduction
```

- URL: <http://localhost:8810>
- Language: Dutch. `./demo reset conduction --lang en` starts it in English.
- House style: `conduction-new`
- Start page: Launchpad. The Dashboard app stays enabled behind it but is never pinned.

## Accounts

Password for every account: `Conduction-demo-2026!`

| User | Name | E-mail | Role | Groups | For |
|---|---|---|---|---|---|
| `noor` | Noor de Vries | `noor@conduction.example` | Staff | medewerkers, dienstverlening | The workplace: boards, tickets, environments |
| `jules` | Jules Bakker | `jules@conduction.example` | Staff | medewerkers, dienstverlening | Colleague on the team |
| `sam` | Sam Pieters | `sam@conduction.example` | Staff | medewerkers, dienstverlening | Colleague on the team |
| `fenna` | Fenna Smit | `fenna@conduction.example` | Staff | medewerkers, dienstverlening | Colleague on the team |
| `joris` | Joris Bakker | `joris@conduction.example` | Staff | medewerkers, dienstverlening | Colleague on the team |
| `fatima.elidrissi` | Fatima el Idrissi | `f.elidrissi@zuiddrecht.example` | Client (Gemeente Zuiddrecht) | none | Mijn Conduction |
| `bram.koster` | Bram Koster | `bram.koster@veldhuis.example` | Client, MKB (Veldhuis Engineering) | none | Mijn Conduction |
| `sanne.devries.nw` | Sanne de Vries | `s.devries@noorderwaard.example` | Client (Gemeente Noorderwaard) | none | Mijn commonground.nu |

The cast comes from the `conduction` example set in OpenRegister (`lib/Settings/example-sets/conduction.json`). The seed links each client account to its Pipelinq contact by that e-mail address. The staff list is `demos/conduction/snapshot/staff.txt`. The team group is `conduction-dienstverlening` in Nextcloud.

## Portals

A client's portal session belongs to one host, so each portal has its own.

| Portal | Address | Sign in as |
|---|---|---|
| Mijn Conduction | <http://localhost:8810/index.php/apps/portaliq/site?portal=mijn-conduction> | `fatima.elidrissi`, `bram.koster` |
| Mijn commonground.nu | <http://127.0.0.1:8810/index.php/apps/portaliq/site?portal=mijn-commonground> | `sanne.devries.nw` |

Open the workplace and Mijn Conduction in two browsers, or in a private window: they share `localhost`.

## Use cases

1. **Staff opens a ticket.** Log in as `noor`. Launchpad opens. Choose Klanttickets and open ticket `T-2026-0871`.
2. **Client replies.** In another browser open Mijn Conduction, log in as `fatima.elidrissi`, go to Tickets, open `T-2026-0871` and send a reply.
3. **Staff sees the reply.** Back as `noor`, reload `T-2026-0871`. Fatima's reply is on the ticket.
4. **A small business client.** Log in to Mijn Conduction as `bram.koster`. You see the overview of an MKB client.
5. **The same list, another brand.** Open Mijn commonground.nu and log in as `sanne.devries.nw`. The client list is the same, in the commonground house style.
6. **Environments with a warning.** As `noor`, open the start page widget Omgevingen met storing. It shows one environment: the back-up check of Gemeente Zuiddrecht is a warning.
