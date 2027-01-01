#!/usr/bin/env python3
"""Read-only public feeds and unauthenticated authorization rejection tests.

No credentials, session, action inputs or tickets are sent. The research commit
route is checked only for mandatory denial with no payload. No body is logged. These tests do not establish the installed version of private code.
"""
from pathlib import Path
import argparse
import concurrent.futures
import html
import json
import math
import os
import re
import secrets
import subprocess
import urllib.parse
import urllib.request

PUBLIC=("jobsfeed","classifiedsfeed","contractfeed","statements","shiprepairsfeed","researchfeed")
WARDEN_REJECT=("wardenfeed","wardenrewardoptions","wardenpreview","wardensessionpreview",
               "wardennpcportraitmanifest","wardenprogressionfeed","wardenshiprepairsget","gscsetup",
               "wardenresearch","wardenresearchpreview","wardenresearchcommit")
BOARD_REJECT=("purchasebundle",)
INBOX_REJECT=("researchrequest",)
SHIP_IDS={"life-support","thruster-vector","long-range-sensors","cargo-handling","warp-core"}
JOB_FIELDS={"Display","Sort Order","Job ID","Title","Employer","Pay","Work Type","Good Fit",
            "Preferred Skills","Required Skills","Qualification","Summary","Details"}

def require(condition,message):
    if not condition:raise ValueError(message)

def decode_response(raw,rid):
    simple={'n':'\n','r':'\r','t':'\t','b':'\b','f':'\f','v':'\v','\\':'\\','"':'"',"'":"'",'/':'/'}
    def unescape_layer(v):
        def decode(m):
            token=m.group(1)
            if token.startswith(('x','u')) and len(token)>1:
                return chr(int(token[1:],16))
            return simple[token]
        return re.sub(r'''\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|[nrtbfv\\/"'])''',decode,v)
    candidates=[raw]
    for _ in range(4):
        for v in candidates[:]:
            for decoded in (html.unescape(v),unescape_layer(v)):
                if decoded not in candidates:candidates.append(decoded)
    for v in candidates:
        for m in re.finditer(r'window\.top\.postMessage\(\s*(\{)',v):
            try:envelope,_=json.JSONDecoder().raw_decode(v[m.start(1):])
            except (ValueError,TypeError):continue
            if (isinstance(envelope,dict) and envelope.get("requestId")==rid
                    and envelope.get("source")=="mothership-contract-service-post"):
                return envelope["payload"]
    raise ValueError("Service response wrapper not decoded")

def request(action):
    require(action in PUBLIC+WARDEN_REJECT+BOARD_REJECT+INBOX_REJECT,"Route outside read-only smoke allowlist")
    rid="post-smoke-"+secrets.token_hex(12)
    params={"action":action,"requestId":rid}
    if action=="researchfeed":params["inbox"]="1"
    body=urllib.parse.urlencode(params).encode()
    with urllib.request.urlopen(urllib.request.Request(os.environ["SERVICE_URL"],data=body),timeout=40) as response:
        raw=response.read().decode()
    try:return decode_response(raw,rid)
    except ValueError:raise ValueError(action+": service envelope not decoded; no response body logged") from None

def numeric(value):return type(value) in (int,float) and math.isfinite(value)

def check_gsc_denial(p):
    # Report only fixed categories. Never log a service response or session.
    require(p["ok"] is False, "gscsetup: missing authentication rejection")
    require(set(p) == {"ok","error"}, "gscsetup: unexpected protected response fields")
    error = p["error"]
    require(isinstance(error, str), "gscsetup: malformed error")
    if error in ("Warden authentication required.", "Invalid Warden session."):
        return
    reasons = (
        (r"gscsetup_ is not (?:defined|a function)", "setup handler missing"),
        (r"verifywardensession_ is not (?:defined|a function)", "session verifier missing"),
        (r"unknown .*action|unsupported .*action|unknown route", "route unavailable"),
        (r"is not defined|is not a function|cannot find function", "missing service function"),
        (r"not configured|configuration", "service configuration error"),
        (r"unexpected token|syntaxerror|cannot read propert", "service runtime error"),
        (r"limit exceeded|too many times|timeout|temporarily unavailable", "service unavailable"),
        (r"session|authentication|permission|unauthori[sz]ed|access denied", "unexpected access error"),
    )
    category = next((label for pattern,label in reasons if re.search(pattern,error,re.I)),
                    "unrecognized rejection")
    raise ValueError("gscsetup: " + category)

def validate(action,p):
    require(isinstance(p,dict) and type(p.get("ok")) is bool,action+": invalid envelope")
    if action == "gscsetup":
        return check_gsc_denial(p)
    if action in WARDEN_REJECT+BOARD_REJECT+INBOX_REJECT:
        if action.startswith("wardenresearch") or action in INBOX_REJECT:
            require(set(p)=={"ok","error"},action+": unexpected protected response fields")
        require(p["ok"] is False,action+": missing authentication rejection")
        require(re.search(r"(warden|board) authentication required|invalid warden session",str(p.get("error","")),re.I) is not None,
                action+": expected explicit authentication rejection")
        require(not any(k in p for k in ("data","active","history","options","rows","contracts","catalogs")),action+": protected data exposed")
        return
    require(p["ok"] is True,action+": public feed not successful")
    if action=="researchfeed":
        # Run the exact player-side allowlist, dependency and range checks.
        # Use stdin and a fixed script. Neither logs nor arguments carry a response body.
        result=subprocess.run(["node","-e",r"""
          const tree=require('./research.js');
          const feed=JSON.parse(require('fs').readFileSync(0,'utf8'));
          tree.apply(feed);
          const labs=Object.values(tree.labs).filter(l=>l.access).map(l=>l.id);
          const available=tree.data.filter(n=>n.status==='Available').map(n=>n.id);
          console.log('Research access='+labs.join(',')+' free='+labs.filter(id=>tree.labs[id].free).join(',')+
            ' eligible='+available.join(',')+' projects='+feed.projects.length+' revision='+feed.revision);
        """],cwd=Path(__file__).resolve().parents[1],input=json.dumps(p,allow_nan=False),
            capture_output=True,text=True,timeout=15)
        require(result.returncode==0,"Research feed failed public schema or player eligibility checks")
        print(result.stdout.strip(),flush=True)
    elif action=="jobsfeed":
        rows=p.get("jobs")
        require(isinstance(rows,list),"Jobs feed rows missing")
        require(all(isinstance(row,dict) and set(row)<=JOB_FIELDS and row.get("Job ID") and row.get("Title") for row in rows),"Jobs public allowlist mismatch")
        require(len({row["Job ID"] for row in rows})==len(rows),"Duplicate job IDs")
    elif action=="classifiedsfeed":
        require(isinstance(p.get("classifieds"),list),"Classifieds rows missing")
        require(all(isinstance(row,dict) and row.get("Title") and str(row.get("Status","")).upper()=="POSTED"
                    and row.get("Price") not in ("",None) for row in p["classifieds"]),"Invalid public classified")
    elif action=="contractfeed":
        require(isinstance(p.get("active"),list) and isinstance(p.get("history"),list),"Contract portfolio schema")
        for row in p["active"]+p["history"]:
            require("GSC" not in row.get("participants",[]),"Corporate assignment leaked into public PC portfolio")
    elif action=="statements":
        rows=p.get("statements")
        require(isinstance(rows,list) and rows,"Statement rows missing")
        keys={str(row.get("key","")).lower() for row in rows}
        require({"john","prue"}<=keys and bool(keys&{"cassidy","cassidy-wright"}),"Expected PC statements missing")
        require(keys<={"john","prue","cassidy","cassidy-wright","business"},"Unexpected statement key")
        require(all(isinstance(row.get("statementText"),str) and row["statementText"].strip() for row in rows),"Statement text missing")
    elif action=="shiprepairsfeed":
        d=p.get("data")
        require(isinstance(d,dict) and set(d)=={"asOf","items"},"Ship repair public schema")
        rows=d["items"]
        require(len(rows)==len(SHIP_IDS) and {r["id"] for r in rows}==SHIP_IDS,"Ship repair IDs")
        for r in rows:
            require(set(r)=={"id","system","estimate","completion","status","effect"},"Ship repair field allowlist")
            require(numeric(r["estimate"]) and r["estimate"]>0 and numeric(r["completion"]) and 0<=r["completion"]<=100,"Ship repair numeric invariant")
        # Estimates and completion are campaign data, not invariant constants.

def check(action):
    from export_audit import audit
    payload=request(action)
    if action=="researchfeed":
        if "inbox" in payload:
            flag=payload.pop("inbox")
            require(type(flag) is int and flag==1,"Invalid research request capability")
            check("researchrequest")
            print("Request inbox enabled. Signed-out submission rejected.",flush=True)
        else:
            print("Request inbox unavailable. Legacy feed only.",flush=True)
    validate(action,payload)
    audit(action,payload)
    print(action+": PASS",flush=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--ship-only",action="store_true")
    args=parser.parse_args()
    actions=("shiprepairsfeed","wardenshiprepairsget") if args.ship_only else PUBLIC+WARDEN_REJECT+BOARD_REJECT
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(check,actions))
    print(f"PASS: {len(actions)} read-only/unauthenticated base route checks; no credentials, tickets or operation payloads sent.")

if __name__=="__main__":main()
