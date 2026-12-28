# Office EU: what the board measure covers

Measured by `.github/compdiff/officeeu.tsv` in the Image workflow (`-f demo=officeeu`). The rows follow the
upstream spec in design-system `scripts/screens/compdiff/specs/officeeu.tsv`, with this demo's paths.

## Measured

Header, SignIn, SignInSignature, FilesList, FilesGrid, FilesDetails, FilesSharing, FilesNew, FilesSearch,
FilesViewer and LpWorkspace.

## Not measured yet, and why

- FilesEmpty: the seed has no empty folder for Youssef (the board draws an empty customer folder). Seed one,
  then add the row from upstream.
- FilesViewer: measured, but the board draws Euro-Office's editor, which only renders when the run starts the
  demo's office part. A run without it shows the row as failed, not as a design gap.
- LpWorkspace for the office account: the board is one; the row measures it as Youssef, the single office user.
- Sidebar, AppMenu, WidgetChrome, ItemShape: parts sheets, measured inside the pages above.
- Main, Landing, Concept: the brand sheet and the static site office.eu, no Nextcloud page.
- DqCases and the Pt* boards: dossiq and a portaliq site are not part of this demo.
- The *Dark boards: the demo has no dark theme switch in its measure; parked until it does.
- No Mail or Calendar boards exist in `screens-src/officeeu`.

## Gaps the measure cannot close

- FilesDetails: Nextcloud 35's file sidebar has no Details tab. The board draws one (preview, properties and
  labels), so the row opens the sidebar through the row's Details action and measures it on its first tab. Flags
  on the tab strip are a gap in Nextcloud's markup, not a defect in the house style.
- FilesSearch: the filter the board draws is the navigation's own search field ("Hier zoeken"). The header's
  "Zoek" buttons open the contacts menu, so the row fills the navigation field instead.
- Header: the Bestanden pin is drawn closed on the board, while the measured page is the Files app, so the pin is
  open on live.
- Files toolbar (FilesDetails, FilesSharing, FilesNew, FilesSearch): the toolbar counts 8 controls against the
  board's 7, because Nextcloud renders the root crumb as `a[role=button]` where the board draws a plain link, and it
  starts at x 321 against 288, because Nextcloud keeps room for the navigation toggle. With the sidebar open
  Nextcloud also folds the filter chips (Type, Aangepast, Labels, Mensen) into one filter menu, so those boards count
  5 controls, and the board's "Aangepast" chip pairs with the column head of the same name.
- FilesDetails: with no Details tab, the board's version rows and the current version's actions button pair with
  the sharing entries of the tab that opens. They are part of the Details tab gap above.
- FilesNew: the Nieuw button is measured with the pointer still on it after the click that opens the menu, so it
  reads the hover blue (#175CD3) where the board draws the resting blue (#1570EF). That is the measure's pointer,
  not the house style. The board also draws the page behind the menu #FAFAFA, where the other Files boards and the
  live page are white.
- FilesSharing and FilesDetails: the measure pairs the board's list card with the whole content area rather than
  the live list card, which is drawn (16px corners, edge, 746px against the board's 747) and then counts as an
  extra card. A pairing question for the measure, not a style flag.
- FilesSharing: the two share fields ("Namen of teams invoeren", the e-mail field) are Nextcloud's select with
  a dropdown button, which the measure reads as two extra toolbars; the board draws plain search fields. That is
  style work left open, not a gap.
- FilesSearch: Nextcloud 35 adds an "Overal zoeken" button next to the search term chip; the board has none.
- FilesViewer: opening the .docx starts the full Euro-Office editor, while the board draws Nextcloud's preview
  dialog. Matching it means changing which app opens the file, not a style.

## Baseline

The baseline on main is recorded in the pull request body, per board, with the run URL.
