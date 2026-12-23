#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
"""Writes demos/conduction/portal-seed/<portal>.json from the conduction example set.

The client of each portal (Gemeente Zuiddrecht on Mijn Conduction, Gemeente
Noorderwaard on Mijn commonground.nu) is taken from the conduction example set
of pipelinq, stackiq and shillinq, with the cast of OpenRegister's part filled
in, so seed.php tells the same story as the local demo. Staff stay
placeholders ({{staff:noor}}), object references become {{ref:<key>}}, dates
keep the example set's relative expressions. Back-office rows (leads, tasks,
payments, the ticket history before the drawn tickets) stay out.

    python3 demos/conduction/portal-seed/from-example-sets.py \
        --openregister ../openregister --pipelinq ../pipelinq \
        --stackiq ../stackiq --shillinq ../shillinq
"""
import argparse
import json
import os
import re
import sys

PORTALS = {
    'mijn-conduction': ('zuiddrecht', 'cd-contact-fatima'),
    'mijn-commonground': ('noorderwaard', 'cd-contact-sanne'),
}
STAFF = {'noor', 'jules', 'sam', 'fenna', 'joris'}
LEFT_OUT = ('lead',)
MONTHS_OF_INVOICES = 12


def example_set(checkout, app):
    path = os.path.join(checkout, 'lib', 'Settings', 'example-sets', 'conduction.json')
    with open(path, encoding='utf-8') as handle:
        return json.load(handle)


def cast_value(cast, match):
    key, field = match.group(1).split('.', 1)
    if key in STAFF and field == 'uid':
        return '{{staff:%s}}' % key
    entry = cast.get(key)
    if entry is None:
        sys.exit('The cast has no %s.' % key)
    if field == 'contactsUid' and field not in entry:
        # The example set loader makes an address book card; over HTTP there is none, so a stable uid stands in.
        return 'portal-seed-' + key
    for part in field.split('.'):
        entry = entry[part]
    return str(entry)


def environments(chosen):
    return [o for o in chosen if o['schema'] == 'clientEnvironment']


def environment_first(chosen):
    """The rows with the client's environments before its tickets.

    pipelinq derives a ticket's 'Hoort bij' from its environment when the
    ticket is saved, so the environment has to exist by then.
    """
    tickets = [i for i, o in enumerate(chosen) if o['schema'] == 'ticket']
    if not tickets:
        return chosen
    found = environments(chosen)
    rest = [o for o in chosen if o['schema'] != 'clientEnvironment']
    at = min(i for i, o in enumerate(rest) if o['schema'] == 'ticket')
    return rest[:at] + found + rest[at:]


def story(org, objects, cast):
    client = 'cd-client-' + org
    customer = 'cd-customer-' + org
    ref = '{{object:%s.id}}'
    chosen = [o for o in objects['pipelinq'] if o['key'] == client or (
        o['schema'] in ('contact', 'ticket', 'salesContract') and ref % client in json.dumps(o))]
    contracts = [o['key'] for o in chosen if o['schema'] == 'salesContract']
    chosen += [o for o in objects['pipelinq'] if o['schema'] == 'slaPolicy'
               and any(ref % key in json.dumps(o) for key in contracts)]
    chosen += [o for o in objects['stackiq'] if '{{cast:%s.identifier}}' % org in json.dumps(o.get('lookups', {}))]
    for o in objects['shillinq']:
        if o['key'] == customer:
            chosen.append(o)
        elif o['schema'] == 'RecurringInvoiceProfile' and ref % customer in json.dumps(o):
            # The subscription states the contracted seats and storage the portal measures against (PtStart).
            chosen.append(o)
        elif o['schema'] == 'ARInvoice' and ref % customer in json.dumps(o):
            month = re.search(r'm-(\d+)\+', o['data'].get('invoiceDate', ''))
            if month and int(month.group(1)) < MONTHS_OF_INVOICES:
                chosen.append(o)

    chosen = environment_first(chosen)
    rows = []
    for o in chosen:
        data = {k: v for k, v in o['data'].items() if k not in LEFT_OUT}
        if o['schema'] == 'CustomerMaster':
            # shillinq scopes a client's invoices through this link (portal-client-invoices).
            data['externalReference'] = '{{ref:%s}}' % client
        if o['schema'] == 'ticket' and 'environment' not in data and len(environments(chosen)) == 1:
            # A client with one environment: its tickets are about it, so pipelinq writes 'Hoort bij' (board PtTicket).
            data['environment'] = '{{object:%s.id}}' % environments(chosen)[0]['key']
        text = json.dumps(data, ensure_ascii=False)
        text = re.sub(r'\{\{cast:([A-Za-z0-9_.]+)\}\}', lambda m: json.dumps(cast_value(cast, m))[1:-1], text)
        text = re.sub(r'\{\{object:([a-z0-9-]+)\.id\}\}', r'{{ref:\1}}', text)
        text = text.replace('{{lookup:client}}', '{{ref:%s}}' % client)
        rows.append({'key': o['key'], 'register': o['register'], 'schema': o['schema'], 'data': json.loads(text)})

    missing = set(re.findall(r'\{\{ref:([a-z0-9-]+)\}\}', json.dumps(rows))) - {r['key'] for r in rows}
    if missing:
        sys.exit('The %s story refers to rows it does not carry: %s' % (org, ', '.join(sorted(missing))))
    return rows


def main():
    parser = argparse.ArgumentParser()
    for app in ('openregister', 'pipelinq', 'stackiq', 'shillinq'):
        parser.add_argument('--' + app, required=True, help='a checkout of ConductionNL/' + app)
    args = parser.parse_args()

    cast_set = example_set(args.openregister, 'openregister')['cast']
    cast = {e['key']: e for e in cast_set['people'] + cast_set['organisations']}
    objects = {app: example_set(getattr(args, app), app)['objects'] for app in ('pipelinq', 'stackiq', 'shillinq')}
    target = os.path.dirname(os.path.abspath(__file__))

    for portal, (org, contact) in PORTALS.items():
        rows = story(org, objects, cast)
        document = {
            '$comment': 'Written by from-example-sets.py from the conduction example set '
                        '(pipelinq, stackiq, shillinq); change the example set and run it again, not this file.',
            'portal': portal,
            'client': 'cd-client-' + org,
            'mainContact': contact,
            'objects': rows,
        }
        with open(os.path.join(target, portal + '.json'), 'w', encoding='utf-8') as handle:
            json.dump(document, handle, ensure_ascii=False, indent=1)
            handle.write('\n')
        print('%s: %d rows' % (portal, len(rows)))


if __name__ == '__main__':
    main()
