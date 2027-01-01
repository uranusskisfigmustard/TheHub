"""Validate and reconcile only the public statement format."""
import datetime
import hashlib
import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data'
FILES = {'player': 'player-statements.json', 'business': 'business-statement.json'}
NAMES = {'john': 'JOHN SOBIESKI', 'prue': 'PRUDENCE GREYMORE',
         'cassidy': 'CASSIDY WRIGHT', 'business': 'GSC'}
PC = set(NAMES) - {'business'}
FIELDS = {'key', 'character', 'asOf', 'statementText'}

def check(ok, message):
    if not ok:
        raise ValueError(message)

def clean(text):
    return text.removeprefix('\ufeff').removeprefix('\u200b')

def valid_date(value):
    check(isinstance(value, str) and re.fullmatch(r'[0-9]{4}-[0-9]{3}', value), 'Invalid statement date')
    year, day = map(int, value.split('-'))
    year -= 211
    check(day > 0 and (datetime.date(year, 1, 1) + datetime.timedelta(days=day-1)).year == year,
          'Invalid campaign ordinal')

def validate_row(row):
    check(isinstance(row, dict) and set(row) == FIELDS and all(isinstance(v, str) for v in row.values()),
          'Unexpected statement fields or types')
    key = 'cassidy' if row['key'] == 'cassidy-wright' else row['key']
    check(key in NAMES and row['character'] == NAMES[key], 'Unexpected statement identity')
    date = row['asOf']
    valid_date(date)
    body = clean(row['statementText'])
    heading = 'BUSINESS ACCOUNT / CREDIT' if key == 'business' else 'CLAIMS REGISTRY / RECOVERY DEBT'
    check(body.startswith('== HUB ' + heading + ' ==\n') and body.endswith('> _'),
          'Incomplete statement body')
    for field, value in [('SUBJECT', NAMES[key]), ('AS OF', date)]:
        check(re.findall('^' + field + r':[ \t]*(.*)$', body, re.M) == [value],
              'Statement header disagrees with export')
    check(not re.search(r'#(?:REF!|N/A|VALUE!|DIV/0!|ERROR!|NAME\?|NUM!|NULL!)', body),
          'Spreadsheet error in statement')
    return {'key': key, 'character': NAMES[key], 'asOf': date,
            'statementText': body if key == 'business' else row['statementText']}

def parse(payload, group):
    check(isinstance(payload, dict) and payload.get('ok') is True and
          isinstance(payload.get('statements'), list), 'Invalid statement envelope')
    rows = {}
    for item in payload['statements']:
        check(isinstance(item, dict) and item.get('key') in set(NAMES) | {'cassidy-wright'},
              'Unexpected statement key')
        if (item['key'] == 'business') != (group == 'business'):
            continue
        row = validate_row(item)
        check(row['key'] not in rows, 'Duplicate statement key')
        rows[row['key']] = row
    if group == 'business':
        check(set(rows) == {'business'}, 'Business statement unavailable')
        return {'ok': True, 'statement': rows['business']}
    check(set(rows) == PC, 'Missing player statement')
    return {'ok': True, 'statements': [rows[k] for k in sorted(rows)], 'count': len(rows)}

def equivalent(a, b):
    def plain(data):
        rows = data['statements'] if 'statements' in data else [data['statement']]
        return {r['key']: (r['character'], r['asOf'], clean(r['statementText'])) for r in rows}
    return plain(a) == plain(b)

def compare(payload):
    for group, name in FILES.items():
        saved = json.loads((DATA/name).read_text(encoding='utf8'))
        try:
            current = parse(payload, group)
        except ValueError as error:
            print(f'::warning::{group} statement comparison unavailable. {error}')
            continue
        if equivalent(current, saved):
            print(f'{group} statements match verified checkout')
        else:
            print(f'::warning::{group} statement content differs from checkout. Reconcile before publication.')

def candidate(group, payload, previous, date='', digest=''):
    outgoing = parse(payload, group)
    if group == 'business':
        row = outgoing['statement']
        check(date == row['asOf'], 'Business verification date mismatch')
        check(isinstance(digest, str) and
              hashlib.sha256(row['statementText'].encode('utf8')).hexdigest() == digest.lower(),
              'Business verification hash mismatch')
        check(date >= previous['statement']['asOf'], 'Refusing to replace a newer statement export')
    else:
        saved = parse(previous, 'player')
        dates = {row['key']: row['asOf'] for row in saved['statements']}
        for row in outgoing['statements']:
            check(row['asOf'] >= dates[row['key']],
                  f"Refusing to replace a newer statement for {row['key']}")
    return outgoing

def stage(group, fetch, path, date='', digest='', dry_run=False):
    original = path.read_bytes()
    previous = json.loads(original)
    first = candidate(group, fetch(), previous, date, digest)
    if equivalent(first, previous):
        return 'MATCH'
    # Check again only for a proposed change. Prevent publishing a moving export.
    second = candidate(group, fetch(), previous, date, digest)
    check(first == second and path.read_bytes() == original, 'Statement source changed during comparison')
    if dry_run:
        return 'DIFF'
    import tempfile
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        pending = Path(handle.name)
        handle.write((json.dumps(first, ensure_ascii=False, indent=2) + '\n').encode('utf8'))
    try:
        check(json.loads(pending.read_bytes()) == first, 'Staged statement readback failed')
        pending.replace(path)
    finally:
        pending.unlink(missing_ok=True)
    return 'UPDATED'

if __name__ == '__main__':
    import argparse
    import os
    import runpy
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('group', choices=FILES)
    parser.add_argument('--check', action='store_true', help='Read-only comparison')
    args = parser.parse_args()
    service = runpy.run_path(str(Path(__file__).with_name('check-live-service.py')))
    try:
        result = stage(args.group, lambda: service['request']('statements'), DATA/FILES[args.group],
                       os.getenv('EXPECTED_AS_OF', ''), os.getenv('EXPECTED_SHA256', ''), args.check)
        print(f'{args.group} statement export {result}')
        if result == 'DIFF':
            raise SystemExit(1)
    except ValueError as exc:
        raise SystemExit(f'Statement sync refused. {exc}') from None
    except Exception:
        raise SystemExit('Statement sync failed. Review the public service and retry.') from None
