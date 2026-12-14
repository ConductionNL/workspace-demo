# Office EU

An Office EU workspace: Nextcloud in the officeeu house style, with Files as the start app and the Euro-Office suite always on. It is the office suite demo.

```bash
./demo up officeeu        # http://localhost:8820, also starts the shared Euro-Office
./demo check officeeu
```

Euro-Office is the one all demos share (`base/shared`, <http://localhost:8090>), and `./demo up officeeu` starts it. Documents in Files open in its editor in the browser.

## People

Every account has the password `OfficeEU-demo-2026!`, which is public. Mail addresses use the demo's own domain, `officeeu.demo.example`.

| Login | Name | Team |
|---|---|---|
| `youssef.achahbar` | Youssef Achahbar | Team klantsucces (owns the project folder) |
| `lena.bakker` | Lena Bakker | Team klantsucces |
| `sanne.devries` | Sanne de Vries | Team klantsucces |
| `milan.kovac` | Milan Kovač | Team financiën |
| `eva.horvath` | Eva Horváth | Team financiën, administrator |

## Files

Youssef's project folder **Architectenbureau Lindt** holds what the officeeu Files boards draw (FilesList, FilesDetails, FilesSharing):

- the folders 01 Offerte, 02 Contract, 03 Migratie and Tekeningen (starred);
- a Migratieplan (docx, with an older version), a Gebruikersoverzicht (xlsx), a Kick-off presentatie (pptx), a Verwerkersovereenkomst (pdf), Notities kick-off (md) and the Logo Lindt (png).

Sharing: 03 Migratie is shared with Team klantsucces, and 02 Contract and the Gebruikersoverzicht with Sanne. Lena has the whole folder, so she can edit the Migratieplan. The files are in `snapshot/files`, and `snapshot/seed.sh` uploads them over WebDAV.

The teams use ordinary shared folders, because groupfolders is not in the central image.
