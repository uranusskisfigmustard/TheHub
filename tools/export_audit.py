"""Compare approved public output only. Never print rows, statement text or raw responses."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = {
    "jobsfeed": ("Sort Order", "Job ID", "Title", "Employer", "Pay", "Work Type",
                 "Good Fit", "Preferred Skills", "Required Skills", "Qualification", "Summary", "Details"),
    "classifiedsfeed": ("Sort Order", "Title", "Price", "Category", "Description", "Status"),
}

def fingerprint(action, rows):
    # Compare all visible fields independently of shuffle order and Sheets numeric types.
    fields = FIELDS[action]
    values = sorted([[str(row.get(k) if row.get(k) is not None else "").strip()
                      for k in fields] for row in rows])
    return hashlib.sha256(json.dumps(values, ensure_ascii=False).encode()).hexdigest()

def repair_match(source, live):
    """Compare approved fallback numbers by stable ID. A newer live update can differ."""
    import re
    block = re.search(r'<script type="application/json" id="repairData">(.*?)</script>', source, re.S)
    if not block:
        raise ValueError("Missing public repair fallback")
    def amounts(data):
        items = data["items"]
        by_id = {r["id"]: (r["estimate"], r["completion"]) for r in items}
        if len(by_id) != len(items):
            raise ValueError("Duplicate public repair ID")
        return by_id
    return amounts(json.loads(block[1])) == amounts(live)

def audit(action, payload):
    if action in FIELDS:
        rows = payload["jobs" if action == "jobsfeed" else "classifieds"]
        print(f"{action} public rows={len(rows)} sha256={fingerprint(action, rows)}", flush=True)
    if action == "shiprepairsfeed":
        same = repair_match((ROOT/"ship-repairs.html").read_text(encoding="utf8"), payload["data"])
        print("Ship estimates and completion match checkout" if same else
              "REVIEW: live repair estimates or completion differ from fallback", flush=True)
    if action == "statements":
        from statement_sync import compare
        compare(payload)

def sheet(path, title):
    data = json.loads(path.read_text(encoding='utf8'))
    if data['range'].split('!')[0].strip("'") != title or not data['range'].split('!')[1].startswith('A1:'):
        raise ValueError('Expected complete A1 export from ' + title)
    return data

def reconcile(folder, run_log=None):
    """Read-only connected maintenance. Run with fresh complete ranges outside Git."""
    import runpy
    import statement_sync as statements
    from publish_hub_news import prepare_publication
    if folder == ROOT or ROOT in folder.parents:
        raise ValueError('Use private input storage outside the repository')
    def read(key, title):
        return sheet(folder/(key+'.json'), title)
    def snapshot(name):
        return json.loads((ROOT/'data'/name).read_text(encoding='utf8'))
    failed = []
    def check(label, success):
        print(label, 'MATCH' if success else 'DIFF')
        if not success:
            failed.append(label)
    for group, key, title in [('player', 'pc', 'Statements Web Export'),
                              ('business', 'corp', 'Business Statements Web Export')]:
        headers, *values = read(key, title)['values']
        if headers != ['Key', 'Character', 'As Of', 'Statement Text']:
            raise ValueError('Unexpected statement columns')
        fields = ['key', 'character', 'asOf', 'statementText']
        rows = [dict(zip(fields, row, strict=True)) for row in values if any(row)]
        generated = statements.parse({'ok': True, 'statements': rows}, group)
        check(group, statements.equivalent(generated, snapshot(statements.FILES[group])))
    build = runpy.run_path(str(ROOT/'tools/build-player-equipment.py'))['outputs']
    outputs = build(read('inv', 'M5 Shared Inventory'), read('rules', 'Pharmaceutical Rules'),
                    read('catalog', 'Hub Purchase Catalog'), snapshot('shared-equipment.json')['updated'])
    for name, value in outputs.items():
        check(name, (ROOT/name).read_text(encoding='utf8') == value)
    news = snapshot('hub-news.json')
    # Do not move the editorial cutoff or infer approval from the real date.
    check('news', prepare_publication(read('posts', 'Posts')['values'], read('comments', 'Comments')['values'],
                                      news['asOf'], news) == news)
    log = run_log.read_text(encoding='utf8') if run_log else ''
    for action, key, title in [('jobsfeed', 'board', 'Web Export'),
                               ('classifiedsfeed', 'fmt', 'Classifieds Web Export')]:
        headers, *values = read(key, title)['values']
        if tuple(headers[int(key == 'board'):]) != FIELDS[action]:
            raise ValueError('Review changed board export fields')
        rows = [dict(zip(headers, row)) for row in values if any(row) and
                (key != 'board' or str(row[0]).upper() == 'TRUE')]
        summary = f'{action} public rows={len(rows)} sha256={fingerprint(action, rows)}'
        if run_log:
            check(action, summary in log)
        else:
            print('UNVERIFIED. Compare with read-only POST smoke run:', summary)
    if failed:
        raise ValueError('Review differences before publication: ' + ', '.join(failed))

if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--run-log', type=Path)
    args = parser.parse_args()
    reconcile(args.folder.resolve(), args.run_log)
