# Logos for house styles

Some thematiq token sets leave the logo to the administrator, because the set is another organisation's house style. `./demo up <demo> --style <set>` and `./demo style` upload `styles/<set>/logo.*` when it is here, as the Nextcloud logo and the header logo. A `styles/<set>/logoheader.*` is uploaded as the header logo instead (the arms alone, which the workplace bar draws as a square). A `styles/<set>/name` names the demo after the organisation (Nextcloud theming's name). A `styles/<set>/weather.json` (`{"weather": {...}}`, as a demo's workday.json) sets the weather widget's location for every person of the demo. A `styles/<set>/menu.json` (`{"<key>": <value>}`) sets thematiq's menu settings `menu.<key>` as the style's boards draw the bar and the apps menu. A `styles/<set>/rename` (lines `<from>=<to>`, such as `Zuiddrecht=Baarn`) replaces each name in the demo's stored launchpad texts with `occ launchpad:demo:rename` (launchpad#3428 or later), in the OpenProject project names, and, lowercased, in the domain of every account's email address (`pieter@zuiddrecht.example` becomes `pieter@baarn.example`); switching to another style turns the names back.

| Set | Logo | Owner | Source |
|---|---|---|---|
| `baarn` | [logo.png](baarn/logo.png), 600 × 143 | Gemeente Baarn | baarn.nl, the logo in the site header |
| `baarn` | [logoheader.png](baarn/logoheader.png), 143 × 143 | Gemeente Baarn | the arms of logo.png, as design-system's `assets/baarn/emblem.svg` |

These logos belong to their owners. They are not covered by this repository's licence. Use them only in a demo, and only with the owner's permission.
