# Office EU

Office EU hosts Nextcloud for small businesses and single users. This demo is the environment its customers work in: Nextcloud in the officeeu house style, Euro-Office always on, and Launchpad as the start page. Mail and Pipelinq are part of the workspace. Every person and company is made up.

Details of the build: [demos/officeeu/README.md](../demos/officeeu/README.md).

## Start

```bash
./demo up officeeu        # also starts the shared Euro-Office
./demo check officeeu
```

- URL: <http://localhost:8820>. Euro-Office, shared by all demos, runs on <http://localhost:8090>.
- Language: Dutch. The accounts carry Dutch, so Euro-Office menus and spellcheck are Dutch.
- House style: `officeeu`
- Start page: Launchpad, with board officeeu/LpWorkspace for each customer. The Dashboard app stays enabled behind it but is never pinned.
- Apps in the top bar: Launchpad, Files, Office, Calendar, Mail, Pipelinq.

## Accounts

Password for every account: `OfficeEU-demo-2026!`. Mail addresses use the demo's own domain, `officeeu.demo.example`. Every account has a Mail account on the demo's mail server; sharing stays inside a customer's own groups, so the two customers do not find each other.

| User | Name | E-mail | Customer | Groups | For |
|---|---|---|---|---|---|
| `anouk.peeters` | Anouk Peeters | `anouk.peeters@officeeu.demo.example` | Peeters household | peeters | A self-employed photographer in Utrecht |
| `joris.peeters` | Joris Peeters | `joris.peeters@officeeu.demo.example` | Peeters household | peeters | Her partner, on the same subscription |
| `youssef.achahbar` | Youssef Achahbar | `youssef.achahbar@officeeu.demo.example` | Architectenbureau Lindt | lindt, klantsucces | Owns the project folders |
| `lena.bakker` | Lena Bakker | `lena.bakker@officeeu.demo.example` | Architectenbureau Lindt | lindt, klantsucces | Edits the Migratieplan |
| `sanne.devries` | Sanne de Vries | `sanne.devries@officeeu.demo.example` | Architectenbureau Lindt | lindt, klantsucces | Sees the contract folder |
| `milan.kovac` | Milan Kovač | `milan.kovac@officeeu.demo.example` | Architectenbureau Lindt | lindt, financien | Finance, reads the project folders |
| `eva.horvath` | Eva Horváth | `eva.horvath@officeeu.demo.example` | Architectenbureau Lindt | lindt, financien | Group admin of the office's accounts |
| `admin` | Office EU operator | none | Office EU | admin | The operator view. Password `admin`, as in every local demo |

## Use cases

Step-by-step journeys with screenshots, one per person: [journeys/officeeu.md](journeys/officeeu.md).

1. **A document in the browser.** Log in as `youssef.achahbar`. Launchpad opens on Vandaag bij Lindt. Open the folder Architectenbureau Lindt in Files and open the Migratieplan Lindt. Euro-Office edits it in the browser.
2. **A teammate edits the same plan.** Log in as `lena.bakker` in another browser. The folder is shared with Team klantsucces, so she opens the same Migratieplan and edits it.
3. **Mail about the plan.** As `youssef.achahbar` open Mail. Lena's message asks for comments on the Migratieplan; an older message from Eva reports that Bakkerij Mol accepted the quote.
4. **A request becomes a Pipelinq lead.** As `lena.bakker` open Mail: Youssef forwards a website request from Garage Van Rijn. Open Pipelinq to see the customer and the request.
5. **Versions.** As `youssef.achahbar` open the Migratieplan, then Versions in the sidebar. The older version is there; versions older than 30 days are thinned out.
6. **A household.** Log in as `anouk.peeters`. Launchpad opens on Thuis. The folder Familie is shared with Joris; the folder Foto's holds the shoot for Bakkerij Mol and a portfolio on a public link.
7. **Two customers stay apart.** As `anouk.peeters` search for `lena` in the share dialog. Nobody from Lindt appears.
