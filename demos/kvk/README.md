# KVK demo

A demo workplace for the Business Register (Handelsregister) in the house style of KVK, the Netherlands Chamber of Commerce. It holds dossiq for cases, pipelinq for customer contact, OpenRegister for the registers, Launchpad for the start pages and thematiq for the house style. The case types for registering, changing and checking entries in the Business Register are loaded, with five worked-out scenarios.

> **This is a mock-up.** The KVK house style and the KVK logo belong to KVK. They are used with KVK's permission, for a hackathon. Any other use needs KVK's own permission. All names, numbers and data are made up.

```bash
./demo up kvk
```

Open <http://localhost:8750>. Keycloak runs next to it on <http://localhost:8752>. The demo is Dutch by default. An account takes the browser's language at its first login, so with an English browser Sanne reads English; switch under **Settings**, **Personal info**, **Language**.

## Log in

Every member of staff has the password `KVK-demo-2026!`. The administrator is `admin` with password `admin`. Log in with user name and password, or click **Inloggen met je KVK-account**: that button goes through Keycloak, which stands in for the KVK account in this demo.

| User | Name | Role |
| --- | --- | --- |
| `sanne.verhoeven` | Sanne Verhoeven | Registration officer, front office |
| `yusuf.demir` | Yusuf Demir | Registration officer, back office |
| `iris.brouwer` | Iris Brouwer | UBO register officer |
| `marco.hendriks` | Marco Hendriks | Business Register quality officer |
| `petra.kwakman` | Petra Kwakman | Business Register enforcement officer |
| `thomas.akkerman` | mr. Thomas Akkerman | Legal officer |
| `noor.elidrissi` | Noor El Idrissi | Shielding and privacy officer |
| `lotte.degraaf` | Lotte de Graaf | Filings officer |
| `ruud.hofstede` | Ruud Hofstede | Team lead registration |
| `esmee.vos` | Esmée Vos | Customer adviser, contact centre |
| `bas.wolters` | Bas Wolters | Customer adviser, contact centre |

Every member of staff starts on their own Launchpad page, with today's appointments, the KVK news and the work instructions in the folder Werkinstructies. People pickers offer only colleagues: the admin and service accounts are in none of the staff's groups. Ruud is coordinator in dossiq and sees the team's work. Esmée and Bas answer questions from entrepreneurs in pipelinq.

## The scenarios

All businesses, people, addresses and numbers are made up. KVK numbers start with a 9.

1. **Bakkerij De Gouden Korst starts.** Fenna Roelofs prepares her registration as a sole proprietorship online and makes an appointment. Log in as Sanne: the registration is an open case in her work queue.
2. **Groenwerk Van Dijk becomes a private company.** A notary sets up the company and passes on the registration and the ultimate beneficial owners (UBOs). Log in as Yusuf: Mila van Dijk's identity document is missing, so Yusuf asks for more information and the term stops.
3. **Stichting Buurtkracht Oost cannot be found.** The municipality reports that the foundation is not at its registered address. Log in as Marco: he puts the address under investigation.
4. **Kwakkel Advies is late.** Bram Kwakkel has not filed the 2025 annual accounts. Log in as Lotte: the term watch reports the company as late.
5. **Nordlicht Handels opens a branch and is threatened.** A German GmbH opens a branch in Groningen. A month later the branch manager is threatened. Log in as Noor: the urgent request to shield the visiting address is at the top.

The dates move with the calendar: every day they are calculated again from today.

## The demo registers

Two fake registers in OpenRegister, with made-up data:

- **KVK** (register `kvk`): businesses and their branches, such as Groenwerk Van Dijk B.V. with KVK number 90733105.
- **BRP** (register `brp`): registered people, such as Fenna Roelofs with citizen service number 999997002.

Search dossiq for Fenna's number or pipelinq for Groenwerk's KVK number and you find the same data. There is no link with the real KVK or the real BRP.

## How the seed shapes it

Everything specific to KVK is configuration. The house style is a thematiq token set, the case types are dossiq packages (`bezwaar-beroep`, `handelsregister-inschrijving`, `handelsregister-mutaties`, `handelsregister-kwaliteit`) and the people, businesses and cases are OpenRegister's `kvk` example set, installed with `occ openregister:example-set:install kvk --daily`. The apps themselves are generic.

thematiq applies another organisation's house style only after an administrator confirms that the organisation may use it. For this demo Ruben van der Linde gave that confirmation on 30 November 2026, because KVK permitted its house style for a hackathon. [`snapshot/seed.sh`](snapshot/seed.sh) records it the way thematiq's admin page does (`restricted_set_confirmations`), then uploads the KVK logo from [`snapshot/logos/`](snapshot/logos/).

dossiq also installs its automatic packages and municipal demo case types on every instance. They do not belong in a KVK workplace, so the seed removes every case type the four packages do not ship, with its cases. To add a package, put it in `packages` in the seed and install it with `occ dossiq:package:install`.

## Another house style

`./demo up kvk --style <set>` starts this demo in another thematiq house style; the KVK demo's people, cases and boards stay. [House styles](../../docs/SETUPS.md#house-styles) lists every set and how it comes up.

## Settings

Copy `demos/kvk/.env.example` to `demos/kvk/.env`. The settings apply on the first start; change them, then `./demo reset kvk`.

| Setting | Default | Meaning |
|---|---|---|
| `PORT` | `8750` | Port of Nextcloud |
| `KEYCLOAK_PORT` | `8752` | Port of Keycloak |
| `ADMIN_PASSWORD` | `admin` | Password of the administrator |
| `DEMO_PASSWORD` | empty | Another password for the demo users |
| `DEMO_LANGUAGE` | `nl` | Default language: `nl` or `en` |
| `TAG` | `latest` | Version of the images |

## Measured against the boards

The boards in [.github/compdiff/kvk.tsv](../../.github/compdiff/kvk.tsv) are the top bar, the sidebar, the apps menu, the login page, a dashboard and the start pages of Sanne and Ruud. There is no baseline yet, so the measure reports and does not fail. See [docs/SETUPS.md](../../docs/SETUPS.md#measuring-against-the-boards).

## Licence

The code is EUPL-1.2, like the rest of this repository. The KVK house style and logo are not covered by it.
