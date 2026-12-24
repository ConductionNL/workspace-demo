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

## The portal clients on another instance (over HTTP)

The demo gets its clients from the example set. An instance without that set, such as cloud.conduction.nl, gets the same two portal clients from `demos/conduction/portal-seed/seed.php`, over HTTP only (OpenRegister's objects API and portaliq's provisioning API, no occ, no SQL):

- **Mijn Conduction**: Gemeente Zuiddrecht, klant sinds 2024, with its six contacts, contract CON-2024-031 under SLA Plus, the three open tickets of the boards (T-2026-0871 waits on the client, T-2026-0866 in progress, T-2026-0859 new) and resolved ones, the portal messages, zuiddrecht.conduction.cloud with its apps, checks, back-ups, 30 days of uptime and the planned upgrade to Nextcloud 32, and a year of invoices (the last one open, the others paid). Three quotations wait for Fatima's signature: hosting of cloud.zuiddrecht.nl at 0 euro a month without a setup fee and with SLA Plus (OFF-2026-101), a build for one amount (OFF-2026-102) and a strip card of 40 hours, valid 12 months (OFF-2026-103). Signed, a quotation is the contract.
- **Mijn commonground.nu**: Gemeente Noorderwaard on DAWO (noorderwaard.commonground.nu), with Sanne de Vries, pakket Gemeente, four open tickets and one closed, the environment's health, storage and users, the 33.0.2 update and its invoices.

```bash
export PORTAL_SEED_PASSWORD='<password or app password of the admin>'
php demos/conduction/portal-seed/seed.php --base https://cloud.example.nl --user admin \
    --portal mijn-conduction --contact-email you@example.nl --account <uid> --dry-run
```

- `--portal` is `mijn-conduction` or `mijn-commonground`; the story is `demos/conduction/portal-seed/<portal>.json` (`--story` reads another).
- `--contact-email` gives the client's main contact (Fatima el Idrissi, Sanne de Vries) your address. The portal links an account to the client through its verified address, so a test account with that address sees the client's data.
- `--account <uid>` gives that Nextcloud account a client account on the portal, with the `--contact-email` address as its verified address. The Nextcloud account must exist. The seed then makes that account a client administrator (`clientRole`), because the main contact manages the portal for the client: keepiq hands credentials only to a client administrator, and the team page offers invitations only to one.
- `--staff noor=<uid>,jules=<uid>,sam=<uid>,fenna=<uid>,joris=<uid>` puts tickets on real people, so the portal shows their first name as the handler. Left out, tickets have no handler.
- `--without ARInvoice,CustomerMaster` leaves those schemas out. Issuing an invoice in shillinq books it (a GLTransaction and the next invoice number of the administration), so leave the invoices out on an instance whose shillinq keeps real books.
- `--dry-run` says what it would create or update and writes nothing. `--remove` deletes what the story wrote. A schema that keeps its rows for the archive (pipelinq's tickets) refuses the delete; those rows stay, and once the client and its contacts are gone no portal account reaches them.

OpenRegister creates a row in its lifecycle's first state and only moves it along the schema's own transitions. The script does the same: it creates a ticket as `new` and walks it to `in_progress`, `awaiting_customer` or `resolved`, a contract from `draft` to `active`, an invoice from `draft` to `issued` and `paid`.

Each row gets a fixed uuid made from its key, so a second run updates what the first one wrote and adds nothing. Dates are relative to the day of the run: run it again to bring them to today. A register or schema the instance lacks is skipped and named in the output. The story is made from the example set with `demos/conduction/portal-seed/from-example-sets.py`; change the example set and run that again, not the story.

### Conduction intern

`demos/conduction/portal-seed/intern-client.php` sets up Conduction's own client on an instance, so Conduction's people test Mijn Conduction with their existing login. It uses only the HTTP APIs, like `seed.php`:

```bash
export PORTAL_SEED_PASSWORD=<admin app password>
php demos/conduction/portal-seed/intern-client.php --base https://cloud.example.nl --user admin          # dry run
php demos/conduction/portal-seed/intern-client.php --base https://cloud.example.nl --user admin --apply  # write
php demos/conduction/portal-seed/intern-client.php --base https://cloud.example.nl --user admin --verify # check
```

- It finds or creates the pipelinq client `Conduction intern`, with `--support` (default `remco`) as account owner and as the person its portal team shows.
- The client and its contacts are created through pipelinq's own contact-first create, as pipelinq's forms do: each gets a card in the address book of `--user`, because pipelinq requires that card (`contactsUid`). They are found again by name and address, not by uuid.
- For every user in `--people` (default `ruben,robert,remco,remko,thijn,marleen`) it adds a contact under the client with the address of their Nextcloud account, and a portal account on `--portal` (default `mijn-conduction`) with that address verified. That address is how portaliq links the account to the client.
- It gives the client the `--environment` (default `zuiddrecht`, matched on uuid, host or sourceRef). An environment no client holds is assigned. One that another client holds is mirrored under Conduction intern, with its checks, availability days and back-ups; the other client's rows are only read.

Without `--apply` nothing is written. It never deletes and never sends mail. A contact or portal account that already carries a person's address elsewhere is reported as a `CONFLICT` and left alone. `--verify` reads back that each account resolves to the client, that the support contact is set and that the environment belongs to it. `bash demos/conduction/portal-seed/test-intern/test-intern.sh` runs it against a stand-in instance. It was also run against a local Nextcloud 35 with OpenRegister, pipelinq, portaliq and stackiq, the `conduction` example set and the `mijn-conduction` example site: dry run, `--apply`, a second `--apply` that only finds, and `--verify`, with the other client's Zuiddrecht rows unchanged.

## Measure it

`./demo measure conduction ../design-system` measures the conduction and commonground boards with compdiff (`.github/compdiff/conduction.tsv`, accounts in `conduction.env`). The Mijn commonground.nu rows run on `127.0.0.1`, the rest on `localhost`, both on the demo's port. Every account sees no donation request: pipelinq's support note counts as seen.
