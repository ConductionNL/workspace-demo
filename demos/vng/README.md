# VNG

The workplace of the Informatiecentrum of the Vereniging van Nederlandse Gemeenten (VNG), as the boards in design-system `screens-src/vng` draw it (rows Werkplek and De apps in de schil). Advisers answer the questions municipalities ask: Sanne Willems, adviser in the cluster fysiek domein, starts her day in Launchpad, works a question as a case in Dossiq and writes member letters in Files. It is the demo for the commonground.nu offering, and a workspace only: no public site and no portal. The mark is "powered by Conduction"; no hosting or operations partner is named.

*De werkplek van het Informatiecentrum van de VNG. Adviseurs beantwoorden de vragen van gemeenten. Alleen een werkplek: geen publieke site en geen portaal.*

## Install

You need Docker with Compose v2, about 8 GB of RAM free and 15 GB of disk. Port 8830 must be free. No image is published yet, so build it once on your machine:

```bash
git clone https://github.com/ConductionNL/workspace-demo && cd workspace-demo
./demo build vng              # builds the images on this machine and tags them local
./demo up vng --wait          # starts the demo and the shared GreenMail
./demo check vng              # optional: the smoke test
```

Open http://localhost:8830 and sign in with an account below. `./demo reset vng` gives you a clean demo.

## What it holds

- **House style.** thematiq's `vng` set, as vng.nl wears it (blue `#004488`, orange for the call to action, white top bar with the rings). The set is VNG's own, so the seed confirms it as an administrator does.
- **Top bar.** Vandaag (Launchpad), Bestanden, Dossiq, Agenda and Talk, as board vng/Header pins them. The Dashboard is not pinned.
- **Apps.** Launchpad, Dossiq, Pipelinq, OpenCatalogi (the Catalogus of model regulations), OpenRegister, Talk, Calendar, Mail and Contacts.
- **Files.** Sanne's folder Ledenbrieven holds the draft member letter Lbr. 26/072 on the legesverordening 2027, shared with Juridische Zaken. The folder Informatiecentrum, shared with the cluster, holds the work instruction for answering a question.
- **Calendar.** Today's clusteroverleg fysiek domein at 11.00, the webinar preparation and the Model APV meeting, moved to the day the demo starts.
- **Mail.** Two messages in Sanne's inbox: Noor van Dijk of Berkelrode sends her supplement to case Z-2026-04817, and Daan sends the agenda of the clusteroverleg.

- **Start page.** Launchpad's `vng-boards` seed draws board vng/LpToday; launchpad is pinned to the first commit that ships it.

The questions of municipalities are Dossiq cases: the seed installs the `vng` example set (`occ openregister:example-set:install vng --adopt sanne.willems`), which holds the case type "Vraag Informatiecentrum", the six questions of board vng/LpToday (Z-2026-04817 among them) and the accounts marijke.deboer and tom.jansen, in the group vng-informatiecentrum.

## Accounts

The password is `VNG-demo-2026!` for every account.

| Account | Name | Role |
|---|---|---|
| `sanne.willems` | Sanne Willems | Adviser, Informatiecentrum, cluster fysiek domein |
| `marijke.bosman` | Marijke Bosman | Adviser, Informatiecentrum, cluster fysiek domein |
| `daan.kuipers` | Daan Kuipers | Team lead of the cluster fysiek domein |
| `marijke.deboer` | Marijke de Boer | Adviser, reads along for the collegiale toets (made by the `vng` example set) |
| `tom.jansen` | Tom Jansen | Adviser, Informatiecentrum (made by the `vng` example set) |
| `fleur.jansen` | Fleur Jansen | Lawyer, Juridische Zaken |
| `admin` | | Functioneel beheer (password `admin`) |
