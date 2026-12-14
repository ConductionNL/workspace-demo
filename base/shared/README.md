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

Status: the shared project and `./demo infra` are in place. The demos that run their own office or mail container (kvk, ministry, frankendesk, zuiddrecht, and every demo with a `mail` service) still have to be moved onto it. See the branch history.
