#!/usr/bin/env python3
"""Read-only exact-revision verification: Actions status plus live Pages assets."""
import concurrent.futures
import hashlib
import importlib.util
import json
import os
import subprocess
import time
from pathlib import Path
from urllib.parse import quote,urlencode
from urllib.request import Request,urlopen

spec=importlib.util.spec_from_file_location("release",Path(__file__).with_name("check-production.py"))
release=importlib.util.module_from_spec(spec);spec.loader.exec_module(release)
ROOT=release.ROOT
SHA=os.environ["GITHUB_SHA"]
REPO=os.environ["GITHUB_REPOSITORY"]
TOKEN=os.environ["GH_TOKEN"]
SITE=os.environ["PAGES_URL"].rstrip("/")+"/"
API="https://api.github.com/repos/"+REPO
REQUIRED=("Validate player page navigation","pages build and deployment")

def github(path):
    req=Request(API+path,headers={"Authorization":"Bearer "+TOKEN,"Accept":"application/vnd.github+json",
                                  "User-Agent":"TheHub-release-verifier"})
    with urlopen(req,timeout=20) as r:return json.load(r)

def current():
    return github("/git/ref/heads/main")["object"]["sha"]==SHA

def digest(data):return hashlib.sha256(data).hexdigest()

def check_asset(name,expected,attempt):
    url=SITE+quote(name,safe="/")+"?"+urlencode({"release":SHA,"attempt":attempt})
    req=Request(url,headers={"Cache-Control":"no-cache","Accept-Encoding":"identity","User-Agent":"TheHub-release-verifier"})
    try:
        with urlopen(req,timeout=20) as r:
            if r.status!=200 or not r.geturl().startswith(SITE):return name
            return None if digest(r.read())==expected else name
    except Exception:
        return name

def main():
    assert subprocess.check_output(["git","rev-parse","HEAD"],cwd=ROOT,text=True).strip()==SHA
    graph,_=release.release_graph()
    expected={name:digest((ROOT/name).read_bytes()) for name in graph}
    deadline=time.monotonic()+420
    last={}
    while time.monotonic()<deadline:
        if not current():
            print("SUPERSEDED: newer main revision exists; no live verification claimed.")
            return
        runs=github("/actions/runs?"+urlencode({"head_sha":SHA,"branch":"main","per_page":50}))["workflow_runs"]
        status={}
        for name in REQUIRED:
            matches=[r for r in runs if r["name"]==name and r["head_sha"]==SHA]
            if matches:
                newest=max(matches,key=lambda r:r["id"])
                status[name]=(newest["status"],newest["conclusion"],newest["id"])
        if status!=last:
            print("Exact revision status:",status,flush=True);last=status
        if any(s=="completed" and c not in ("success","cancelled") for s,c,_ in status.values()):
            raise RuntimeError("Required CI or Pages run did not succeed")
        if len(status)==len(REQUIRED) and all(s=="completed" and c=="success" for s,c,_ in status.values()):
            break
        time.sleep(8)
    else:
        raise RuntimeError("Required exact-revision CI/Pages evidence not observed")
    for attempt in range(1,5):
        if not current():
            print("SUPERSEDED: newer main revision exists; no live verification claimed.")
            return
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            failed=[x for x in pool.map(lambda n:check_asset(n,expected[n],attempt),graph) if x]
        if not failed:
            if not current():
                print("SUPERSEDED during asset check; no live verification claimed.")
                return
            print(f"VERIFIED LIVE STATIC: exact {SHA}; {len(graph)} assets match checkout SHA-256; both required runs passed.")
            print("Authenticated browser flows, backend installation and mutations are not covered.")
            return
        print(f"Attempt {attempt}: {len(failed)} missing or mismatched assets: "+", ".join(failed),flush=True)
        if attempt<4:time.sleep(12)
    raise RuntimeError("Live Pages assets do not match expected revision")

if __name__=="__main__":main()
