# KVK

A mock-up workplace for the Business Register. KVK is a real organisation; this demo is not by or for KVK, and every person and company in it is made up.

Details of the build: [demos/kvk/README.md](../demos/kvk/README.md).

## Start

```bash
./demo up 8750
```

- URL: <http://localhost:>
- Keycloak: <http://localhost:8752>.
- Language: Dutch by default; `./demo reset kvk --lang nl` or per user under Settings.
- House style: `kvk`. Start page: Launchpad.

## Accounts

Password for every member of staff: `KVK-demo-2026!`. `admin` has password `admin`. Log in with user name and password, or click Inloggen met je KVK-account, which goes through Keycloak.

| User | Name | Role |
|---|---|---|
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

## Use cases

1. **Bakkerij De Gouden Korst starts.** Fenna Roelofs prepares her registration as a sole proprietorship. Log in as `sanne.verhoeven`: the registration is an open case in her work queue.
2. **Groenwerk Van Dijk becomes a private company.** A notary passes on the registration and the ultimate beneficial owners. Log in as `yusuf.demir`: Mila van Dijk's identity document is missing, so Yusuf asks for more information.
3. **Stichting Buurtkracht Oost cannot be found.** The municipality reports that the foundation is not at its registered address. Log in as `marco.hendriks`: he puts the address under investigation.
4. **Kwakkel Advies is late.** Bram Kwakkel has not filed the 2025 annual accounts. Log in as `lotte.degraaf`: the term watch reports the company as late.
5. **Nordlicht Handels opens a branch and is threatened.** A German GmbH opens a branch in Groningen and the branch manager is threatened. Log in as `noor.elidrissi`: the urgent request to shield the visiting address is at the top.

The full story, with the start pages of Sanne and Ruud, is in [demos/kvk/README.md](../demos/kvk/README.md).
