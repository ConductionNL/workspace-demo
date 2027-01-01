# The hosted Zuiddrecht tenant

The public Zuiddrecht demo runs on the `zuiddrecht-prod` tenant (https://cloud.zuiddrecht.nl). It needs no shell and no `occ`: the platform installs the apps and writes the tenant's system config, and OpenRegister installs the demo from one line of that config.

This replaces `tenant/setup.sh`, which a person had to copy onto the Nextcloud pod and run with `kubectl exec`. Everything the script did now comes from the config below, from the platform's app list, or from the `zuiddrecht` example set and the fragments the apps ship for it (OpenRegister change `example-sets-from-config`).

## The tenant's system config

```php
'default_language' => 'en',
'default_locale' => 'en_GB',
'default_phone_region' => 'NL',
'defaultapp' => 'launchpad',
'openregister.example_sets' => [
    'zuiddrecht' => [
        'password' => 'Zuiddrecht-demo-2026!',
        'daily' => true,
        'hardening' => true,
    ],
],
```

For a tenant whose Nextcloud comes from the Nextcloud Helm chart, the same block goes under `nextcloud.configs`, as an extra config file:

```yaml
nextcloud:
  configs:
    zuiddrecht-demo.config.php: |-
      <?php
      $CONFIG = [
        'default_language' => 'en',
        'default_locale' => 'en_GB',
        'default_phone_region' => 'NL',
        'defaultapp' => 'launchpad',
        'openregister.example_sets' => [
          'zuiddrecht' => [
            'password' => 'Zuiddrecht-demo-2026!',
            'daily' => true,
            'hardening' => true,
          ],
        ],
      ];
```

What each option does:

- `password`: the one public password of every account the set creates. A changed password reaches all of them, and the login page, on the next run.
- `daily`: the example data is refreshed every day, so the cases keep current dates.
- `hardening`: nobody but the platform's own administrators stays in group `admin`. OpenRegister records those administrators before the first install and restores the group when the set is removed.
- `adopt` (optional): a list of existing accounts the set may take over, for example `'adopt' => ['sanne']` on a tenant where an account of the story already exists. Leave it out on a fresh tenant.

OpenRegister reads the line in a background job every five minutes, so the demo appears after the next cron runs. It installs the set again only when the entry changes; removing the entry does not remove the demo (an administrator does that in OpenRegister's example-set wizard).

## The platform's app list

Enabled, in the order of the tenant file (`tenant.apps.enabled`): `openregister`, `opencatalogi`, `filinq`, `thematiq`, `launchpad`, `stackiq`, `dossiq`, `pipelinq`, `shillinq`, `portaliq`, `decidiq`, `buildiq`, `keepiq`, `hermiq` and `versioniq`, each pinned in `tenant.apps.versions`; `dashboard` stays enabled. The tenant file also lists `registration`, but self-registration is off for Zuiddrecht (Ruben, 29 December 2026): staff and demo accounts come from the Keycloak realm, and the local demo leaves the app out. Disabled: `firstrunwizard`. When an app that ships part of the set arrives after a refused first run, OpenRegister tries the set again by itself. The local demo carries the same apps at the same versions ([apps.env](../apps.env)).

## Where each former step of setup.sh went

| setup.sh step | Now |
|---|---|
| Language, locale, phone region, Launchpad as the default app | The system config above |
| Enable `dashboard`, disable `firstrunwizard` | The platform's app list |
| Record the platform administrators, empty group `admin` | `hardening` in the config line |
| thematiq token set, top bar pins, login page with the password | thematiq's `zuiddrecht` fragment |
| dossiq support note off, the `lhs-matrix` and `besluitvorming` packages | dossiq's `zuiddrecht` fragment |
| Example data, refreshed daily | `daily` in the config line |
| Launchpad users, groups and boards | launchpad's `zuiddrecht` fragment |
| One password for every demo user | `password` in the config line |
| pieter, marieke and sanne in their teams | OpenRegister's `zuiddrecht` set |
| New accounts land in `demo-bezoekers` | The set's registration block, when the registration app is enabled |
