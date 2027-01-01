# Shared demo infrastructure

One Euro-Office document server and one GreenMail for all demos, instead of one of each per demo. A running Euro-Office takes about 4 GB of memory, so every demo that shares it saves that much.

```bash
./demo infra up       # creates the network and the JWT secret if missing, then starts both
./demo infra status
./demo infra logs [service]
./demo infra down
```

- Network: `workspace-demo-shared` (external, created by `./demo infra up`).
- Euro-Office: `ghcr.io/euro-office/documentserver:v9.3.8`. The browser reaches it on <http://localhost:8090/> (`SHARED_OFFICE_PORT`), and Nextcloud reaches it as `http://euro-office/`. JWT is on. The secret is in `base/shared/.env`, which is generated once and never committed.
- GreenMail: IMAP 3143 and SMTP 3025 as `mail` on the shared network, and its API on <http://localhost:8091/> (`SHARED_MAIL_API_PORT`). Each demo uses its own mail domain, `<demo>.demo.example`, so inboxes stay apart.

## Connecting a demo

The demo's Nextcloud joins `workspace-demo-shared` with the alias `<demo>-nextcloud`. The eurooffice connector gets these settings:

| Setting | Value |
|---|---|
| DocumentServerUrl | `http://localhost:8090/` (from the browser) |
| DocumentServerInternalUrl | `http://euro-office/` (from Nextcloud) |
| StorageUrl | `http://<demo>-nextcloud/` (from the document server) |
| jwt_secret | `OFFICE_JWT_SECRET` from `base/shared/.env` |

Status: kvk, ministry and frankendesk use the shared Euro-Office. Zuiddrecht runs its own Collabora, as the hosted platform does. Their own `office` service is gone, and `./demo up <demo> --with office` starts the shared one. A demo that uses it always joins the shared network, so `./demo up` creates the network first.

## Mail

A demo with a `demos/<demo>/mail-domains` file uses the shared GreenMail instead of its own. That file maps each story domain to the demo's own mail domain, one `<from>=<to>` per line:

```
kvk.example=kvk.demo.example
```

- The shared GreenMail loads every such demo's `demos/<demo>/mail` at its start, with each address moved to the demo's domain, in the folder names and inside the mails. Two demos that tell the same story (woo and zuiddrecht) keep their inboxes apart.
- `./demo up <demo>` starts the shared GreenMail and passes the file to Nextcloud as `MAIL_DOMAINS`. Each person's Mail account then signs in to `<name>@<demo>.demo.example`; their profile keeps their story address.
- GreenMail loads mailboxes only when it starts. After adding a demo's mail, restart it: `./demo infra up --force-recreate mail`.

Every demo with mail is on the shared GreenMail: business, education, frankendesk, kvk, ministry, northwind, woo and zuiddrecht. Their Nextcloud joins `workspace-demo-shared` as `<demo>-nextcloud`. `./demo check <demo>` sends a test mail through it and looks for it in the demo's own inbox (GreenMail's API on `SHARED_MAIL_API_PORT`, 8091).

Not carried over: frankendesk's own GreenMail ran in `Europe/Brussels`; the shared one runs in `Europe/Amsterdam`, the same offset.
