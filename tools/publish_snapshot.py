"""Ensure a validated, bot-synced main revision really reached the Pages site."""
import concurrent.futures
import os
import runpy
import subprocess
import time
from pathlib import Path
from urllib.request import Request, urlopen
from statement_sync import FILES

def publish(release, group, request_build, sleep=time.sleep):
    sha = release['SHA']
    root = release['ROOT']
    current = release['current']
    if not current():
        raise RuntimeError('Main moved before publication. Reconcile against current main.')
    target = 'data/' + FILES[group]
    graph, _ = release['release'].release_graph()
    expected = {name: release['digest']((root/name).read_bytes()) for name in graph}
    if release['check_asset'](target, expected[target], 0) is None:
        if not current():
            raise RuntimeError('Main changed during snapshot verification')
        print(f'{target} already matches Pages for main {sha}. No rebuild requested.')
        return
    # An Actions token push does not trigger the normal branch Pages build.
    if not current():
        raise RuntimeError('Superseded before Pages request')
    request_build()
    for attempt in range(1, 25):
        sleep(10)
        if not current():
            raise RuntimeError('Superseded during Pages publication')
        if release['check_asset'](target, expected[target], attempt):
            continue
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            failed = [x for x in pool.map(lambda n: release['check_asset'](n,expected[n],attempt),graph) if x]
        if not failed and current():
            print(f'VERIFIED LIVE STATIC {sha}. All {len(graph)} release hashes match.')
            return
    raise RuntimeError('Pages output unverified. Rerun after checking the Pages build.')

def main():
    revision = subprocess.check_output(['git','rev-parse','HEAD'], text=True).strip()
    os.environ['GITHUB_SHA'] = revision
    release = runpy.run_path(str(Path(__file__).with_name('verify-live-release.py')))
    def request_build():
        req = Request(release['API'] + '/pages/builds', method='POST', headers={
            'Authorization':'Bearer ' + release['TOKEN'], 'Accept':'application/vnd.github+json'})
        with urlopen(req, timeout=30) as response:
            if response.status != 201:
                raise RuntimeError('Pages build request did not succeed')
    publish(release, os.environ['GROUP'], request_build)

if __name__ == '__main__':
    main()
