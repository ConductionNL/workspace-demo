# Office EU journeys

Three people, three short journeys. Follow one from top to bottom and you show the demo without help. Start the demo first, as in [the Office EU use cases](../officeeu.md): `./demo up officeeu`, then open <http://localhost:8820>. Every account's password is `OfficeEU-demo-2026!`. The demo speaks Dutch, so the buttons below carry their Dutch names.

*Nederlands: drie mensen, drie korte routes. Volg er één van boven naar beneden en je geeft de demo zonder hulp. Start eerst de demo met `./demo up officeeu` en open <http://localhost:8820>. Het wachtwoord is voor elk account `OfficeEU-demo-2026!`.*

The screenshots come from the Image workflow (`.github/screenshots/take.sh`, steps in `.github/screenshots/journeys/officeeu.tsv`). Run it again after the demo changes and the pictures follow.

## Youssef Achahbar: a plan, edited in the browser

Youssef owns the project folders of Architectenbureau Lindt. His goal: get comments on the Migratieplan without sending a file around.

1. **Log in as `youssef.achahbar`.** Launchpad opens on the start page of Architectenbureau Lindt: a greeting, buttons for a new document, his files, the work he left off and his agenda.
   ![Launchpad, the start page of Lindt](../../docs/journeys/officeeu/youssef-1.png)
2. **Open Bestanden, then the folder Architectenbureau Lindt.** The project files are here, shared with Lena Bakker.
   ![The folder Architectenbureau Lindt](../../docs/journeys/officeeu/youssef-2.png)
3. **Click Migratieplan Lindt.docx.** Euro-Office opens it in the browser. Type a line to show it is live.
   ![The Migratieplan in Euro-Office](../../docs/journeys/officeeu/youssef-3.png)
4. **Close the document, open its menu (Acties) and choose Details, then the tab Versies.** The current version and the first one are listed, and every save adds one. Versions are kept for 30 days, named versions for good.
   ![The versions of the Migratieplan](../../docs/journeys/officeeu/youssef-4.png)
5. **Open the app menu (the grid at the left of the top bar) and choose E-mail.** Lena asks for comments on the Migratieplan. An older message from Eva says Bakkerij Mol accepted the quote. Youssef's goal is reached: the team works on one file, and the talk about it sits next to it.
   ![Youssef's inbox](../../docs/journeys/officeeu/youssef-5.png)

## Lena Bakker: a request becomes a lead

Lena edits the Migratieplan and follows up on new customers. Her goal: turn a website request into a lead she can track. Use a second browser, or a private window, so Youssef stays logged in.

1. **Log in as `lena.bakker` and open Bestanden, folder Architectenbureau Lindt.** She sees the same Migratieplan, because Youssef shares the folder with her. Open it and edit it next to Youssef.
   ![Lena's view of the shared folder](../../docs/journeys/officeeu/lena-1.png)
2. **Open the app menu and choose E-mail.** Youssef passes on a website request from Garage Van Rijn and asks her to plan a first meeting.
   ![Lena's inbox with the request from Garage Van Rijn](../../docs/journeys/officeeu/lena-2.png)
3. **Coming: open Pipelinq.** The customer and the request are meant to be there as a lead, *Nieuw kantoorpand Garage Van Rijn*. Today the demo loads that lead, but Pipelinq does not show it to anyone yet, and Pipelinq is not in the top bar or the app menu. Until that is fixed (workspace-demo#413), Lena's journey ends in her inbox.

*Nederlands: komt nog. In Pipelinq hoort de aanvraag als lead te staan. De demo laadt die lead wel, maar Pipelinq toont hem nog aan niemand.*

## Anouk Peeters: a household on the same service

Anouk is a self-employed photographer who shares a subscription with her partner Joris. Her goal: share family files at home and show her work to clients, without seeing another customer.

1. **Log in as `anouk.peeters`.** Launchpad opens on her own start page: the date and her town, a greeting, her files, her recent work and her agenda with the shoot for Bakkerij Mol.
   ![Launchpad, Anouk's start page](../../docs/journeys/officeeu/anouk-1.png)
2. **Open Bestanden.** The folder Familie is shared with Joris. Open Foto's: it holds the shoot for Bakkerij Mol and a portfolio on a public link.
   ![Anouk's files](../../docs/journeys/officeeu/anouk-2.png)
3. **Open the sharing panel of Familie and search for `lena`.** Nobody from Lindt appears. Anouk's goal is reached: the household shares with each other, and customers of Office EU stay apart.
   ![The share search finds nobody from Lindt](../../docs/journeys/officeeu/anouk-3.png)
