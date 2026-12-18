# Gemeente Zuiddrecht

A municipality that does not exist, linked to OpenProject. Staff work from Launchpad with cases in Dossiq and clients in Pipelinq.

Details of the build: [demos/zuiddrecht/README.md](../demos/zuiddrecht/README.md).

## Start

```bash
./demo up municipality
```

- URL: <http://localhost:8080>
- OpenProject: <http://localhost:8081>. Keycloak: <http://localhost:8082>.
- Language: English. Each user switches under Settings, Personal info, Language.
- House style: `zuiddrecht`. Start page: Launchpad.

## Accounts

Password for every member of staff: `Zuiddrecht-demo-2026!`. The same users exist in OpenProject with the same password. `admin` has password `admin` in Nextcloud, OpenProject and Keycloak.

| User | Name | Role | For |
|---|---|---|---|
| `pieter` | Pieter Jansen | Permits | Today, My workplace, Intranet, Permits team, Management information. Three permit cases in Dossiq, the clients and leads in Pipelinq |
| `marieke` | Marieke Jansen | Team lead permits | Manages the Permits team dashboard |
| `sanne` | Sanne de Vries | Permits | Permits team, may add widgets |
| `hanneke` | Hanneke Visser | Management | Management information |
| `communicatie` | Communications team | Intranet | Manages the Zuiddrecht intranet |
| `beheer` | Application manager | Admin pages | The admin pages |
| `nieuw` | Noor Nieuw | New colleague | The first visit, without a dashboard yet |
| `admin` | Administrator | Admin | Password `admin` |

Log in with user name and password, or click Sign in with your municipal account to sign in at Keycloak. Both land in the same account.

## Use cases

1. **A day in permits.** Log in as `pieter`. Launchpad opens on Today. He has three permit cases in Dossiq, clients and leads in Pipelinq, and work packages in OpenProject.
2. **The team lead's view.** Log in as `marieke`, who manages the Permits team dashboard.
3. **Management.** Log in as `hanneke` for Management information.
4. **A first visit.** Log in as `nieuw`: a new colleague on a first visit, without a dashboard yet.
5. **The intranet.** Log in as `communicatie`, the account that manages the Zuiddrecht intranet.
