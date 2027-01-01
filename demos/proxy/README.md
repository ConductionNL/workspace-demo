# Proxy

Proxy is the workspace of a Nextcloud partner's servicedesk: Linux engineers who run customer environments. They start the day in Launchpad and run each customer change as a case in Dossiq, in the proxyservices house style. It is a workspace only: there is no public site and no portal. The mark on the sign-in page is "powered by Conduction".

*Proxy is de werkplek van de servicedesk van een Nextcloud-partner. De engineers beginnen hun dag in Launchpad en voeren een wijziging voor een klant uit als zaak in Dossiq. Er is geen publieke site en geen portaal.*

The house style is design-system set `screens-src/proxyservices` (rows rowPxHuisstijl and rowPxWerkplek) and thematiq token set `proxyservices`. It is another organisation's house style: the seed confirms it for this demo, as an administrator does on thematiq's admin page.

## Install

You need Docker with Compose v2, about 8 GB of RAM free and 20 GB of disk. No node, composer or app build runs on your machine once an image is published; until then `./demo build proxy` builds it here.

```bash
git clone https://github.com/ConductionNL/workspace-demo && cd workspace-demo
./demo build proxy            # until the image is published
./demo up proxy --wait        # http://localhost:8830
./demo check proxy            # optional: the smoke test
```

`./demo reset proxy` gives you a clean demo.

*Nederlands: draai `./demo up proxy --wait` en open http://localhost:8830. Opnieuw beginnen kan met `./demo reset proxy`.*

## People

Every account has the password `Proxy-demo-2026!`, which is public. Mail addresses use the demo's own domain, `proxy.demo.example`. All people and customers are made up.

| Login | Name | Groups |
|---|---|---|
| `sander.vos` | Sander Vos, engineer on today's servicedesk shift | Servicedesk, Linux-engineers |
| `mirthe.deboer` | Mirthe de Boer, reserve for tonight's change | Servicedesk, Linux-engineers |
| `daan.vermeer` | Daan Vermeer, night shift | Servicedesk, Linux-engineers |

## Start page and cases

Launchpad is the start app. Board proxyservices/LpEngineer draws Sander's start: the customer environments and their status, today's tickets, the changes in tonight's maintenance window and the certificates. Launchpad builds it from its `proxyservices-boards` seed once that seed ships; until then Launchpad shows its default page.

Dossiq holds the changes as cases, after board proxyservices/DqCase: change CHG-2026-0412, Nextcloud 32 for Zorggroep Linde, with its steps, environment, documents and the message to the customer. Dossiq loads them from its `proxyservices` example set once that set ships; until then Dossiq starts empty.

Pinned in the top bar: Launchpad, Dossiq, Files, Calendar and Mail.
