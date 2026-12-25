#!/usr/bin/env python3
"""Validate the active player/Warden release graph and published JSON, offline."""
import datetime as dt
import json
import math
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[1]
ROUTE_RE=re.compile(r"\{\s*id:\s*'([^']+)',\s*label:\s*'[^']+',\s*href:\s*'([^']+)'")
WARDEN_ROOTS=("warden.html","warden-ship-repairs.html")
PUBLIC_DATA=("campaign-date.json","hub-news.json","player-contacts.json","shared-equipment.json",
             "player-statements.json","business-statement.json")

def require(condition,message):
    if not condition:
        raise ValueError(message)

def local_path(value, parent="index.html"):
    u=urlsplit(value)
    if u.scheme or u.netloc or not u.path or u.path.startswith("/"):
        return None
    path=Path(parent).parent / u.path
    require(".." not in path.parts,"Unexpected parent-relative release dependency")
    return "index.html" if str(path)=="." else path.as_posix()

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.refs=[]
        self.scripts=[]
        self.inline=None

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="script":
            if a.get("src"):
                self.refs.append(a["src"])
            elif a.get("type","").lower() in ("","text/javascript","application/javascript","module"):
                self.inline=[]
        elif tag=="link" and "stylesheet" in (a.get("rel") or "").split() and a.get("href"):
            self.refs.append(a["href"])
        elif tag in ("img","audio","video","source") and a.get("src"):
            self.refs.append(a["src"])
        elif tag=="a" and a.get("href") and urlsplit(a["href"]).path.endswith(".html"):
            self.refs.append(a["href"])

    def handle_data(self,data):
        if self.inline is not None:
            self.inline.append(data)

    def handle_endtag(self,tag):
        if tag=="script" and self.inline is not None:
            self.scripts.append("".join(self.inline))
            self.inline=None

def page_roots(root=ROOT):
    routes=ROUTE_RE.findall((root/"player-routes.js").read_text(encoding="utf-8"))
    require(bool(routes),"No production player routes")
    names=[local_path(href) for _,href in routes]
    require(all(names) and len(set(names))==len(names),"Duplicate or invalid player route")
    return sorted(set(names)|set(WARDEN_ROOTS))

WARDEN_ASSETS = """
warden/base.css warden-player-visual.css warden-performance.css warden/components.css hub-access.css
hub-dialog.js warden-api.js warden/runtime.js warden/console.js warden/corporate.js
warden/rewards.js warden/session.js warden/progression.js warden/npcs.js
warden/factions.js project-status.js research-catalog.js warden/research.js warden/navigation.js warden/managers.js warden/briefing.js warden/dashboard.js
warden/contracts.js warden/reference.js warden/between.js warden/admin.js
warden/connection.js warden/start.js
""".split()

def check_warden(source):
    page=Page()
    page.feed(source)
    page.close()
    assets=[local_path(ref) for ref in page.refs if urlsplit(ref).path.endswith((".css",".js"))]
    require(assets==WARDEN_ASSETS, "Missing, duplicate or misordered Warden assets")
    require(not page.scripts and "document.write" not in source, "Unexpected inline Warden bootstrap")
    scripts=re.findall(r"<script\b[^>]*>",source,re.I)
    require(len(scripts)==sum(x.endswith(".js") for x in assets) and
            all(re.search(r"\sdefer(?:\s|>)",tag) and not re.search(r"\sasync\b",tag) for tag in scripts),
            "Warden scripts must execute in deferred order")

def contact_assets(root):
    entries = read_json(root/'data/player-contacts.json')['entries']
    paths = set()
    for row in entries:
        if 'portrait' in row:
            name = row['portrait']
            require(isinstance(name,str) and re.fullmatch(r'assets/(?:portraits|logos)/[a-z0-9-]+\.(?:png|jpe?g|webp)',name),
                    'Unexpected public contact asset')
            paths.add(name)
    return sorted(paths)

def release_graph(root=ROOT):
    pending=page_roots(root)+["data/"+name for name in PUBLIC_DATA]
    seen=set()
    inline={}
    while pending:
        name=pending.pop()
        if name in seen:
            continue
        file=root/name
        require(file.is_file(),"Missing release asset: "+name)
        seen.add(name)
        if name == "data/player-contacts.json":
            pending.extend(contact_assets(root))
        if file.suffix.lower()==".html":
            source=file.read_text(encoding="utf-8")
            p=Page()
            p.feed(source)
            p.close()
            if name=="warden.html":
                check_warden(source)
            inline[name]=p.scripts
            pending.extend(x for ref in p.refs if (x:=local_path(ref,name)) is not None)
    return sorted(seen),inline

def unique_object(pairs):
    result={}
    for key,value in pairs:
        require(key not in result,"Duplicate JSON object key")
        result[key]=value
    return result

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"),object_pairs_hook=unique_object,
                      parse_constant=lambda x: (_ for _ in ()).throw(ValueError("Non-finite JSON number")))

def stamp(value):
    require(isinstance(value,str) and re.fullmatch(r"\d{4}-\d{3}",value) is not None,"Invalid campaign date")
    year,day=map(int,value.split("-"))
    year -= 211
    parsed=dt.date(year,1,1)+dt.timedelta(days=day-1)
    require(day>=1 and parsed.year==year,"Invalid campaign ordinal")
    return parsed

def nonempty(value):
    return isinstance(value,str) and bool(value.strip())

def number(value):
    return type(value) in (int,float) and math.isfinite(value)

def validate_snapshots(root=ROOT):
    d={name:read_json(root/"data"/name) for name in PUBLIC_DATA}
    import statement_sync as sync
    clock=d["campaign-date.json"]
    require(set(clock) == {"schemaVersion","asOf","role","mode","anchorCampaignDate","anchorRealDate"}, "Unexpected clock field")
    require(clock["schemaVersion"]==1,"Campaign clock schema")
    stamp(clock["asOf"]);stamp(clock["anchorCampaignDate"]);dt.date.fromisoformat(clock["anchorRealDate"])
    require(clock["mode"] in ("RUNNING","PAUSED"),"Invalid clock mode")
    require(clock["asOf"]>=clock["anchorCampaignDate"],"Clock snapshot before anchor")
    if clock["mode"]=="PAUSED": require(clock["asOf"]==clock["anchorCampaignDate"],"Paused clock mismatch")
    news=d["hub-news.json"]
    require(set(news)=={"schemaVersion","asOf","publicationMode","posts"}, "Unexpected News field")
    require(news["schemaVersion"]==1 and isinstance(news["posts"],list),"News schema")
    end=stamp(news["asOf"]);ids=set()
    for post in news["posts"]:
        require(set(post) <= {"id","visibility","date","source","title","typeLabel","body","summary",
                              "category","comments","originDate","receivedDate"}, "Unexpected News field")
        require(post["visibility"]=="PUBLIC" and post["id"] not in ids,"News visibility or duplicate ID")
        ids.add(post["id"])
        start=stamp(post["date"])
        require(start<=end,"News post after snapshot release date")
        require(post["category"] in ("local","outside","discussion"),"Unknown News category")
        require(all(nonempty(post[k]) for k in ("title","typeLabel","source","summary")),"Missing News field")
        require(isinstance(post["body"],list) and all(nonempty(x) for x in post["body"]),"News body invalid")
        for comment in post.get("comments",[]):
            require(set(comment)=={"by","date","text"} and nonempty(comment["by"]) and nonempty(comment["text"]),"News comment schema")
            require(start<=stamp(comment["date"])<=end,"News comment outside release interval")
    equip=d["shared-equipment.json"]
    require(number(equip["resaleRate"]) and equip["resaleRate"]==0.5,"Invalid equipment resale rate")
    require(set(equip)=={"updated","scope","resaleRate","items"}, "Unexpected equipment field")
    require(isinstance(equip["items"],list) and equip["items"],"Equipment items invalid")
    dt.date.fromisoformat(equip["updated"])
    for item in equip["items"]:
        require(all(nonempty(item[k]) for k in ("unit","category","notes")), "Invalid public inventory metadata")
        require(set(item)=={"item","quantity","marketPrice","category","unit","notes"}, "Unexpected inventory field")
        require(nonempty(item["item"]) and all(number(item[k]) and item[k]>=0 for k in ("quantity","marketPrice")),"Invalid equipment value")
    def statement(row):
        require(set(row)=={"key","character","asOf","statementText"},"Unexpected statement fields")
        require(nonempty(row["character"]) and nonempty(row["statementText"]),"Empty statement")
        stamp(row["asOf"])
    players=d["player-statements.json"]
    rows=players["statements"]
    require(players["ok"] is True and players["count"]==len(rows),"Player statement count mismatch")
    require(len(rows)==3 and {x["key"] for x in rows}=={"john","prue","cassidy"},"Player statement keys")
    for row in rows:statement(row)
    business=d["business-statement.json"]
    require(business["ok"] is True and business["statement"]["key"]=="business","Business statement missing")
    statement(business["statement"])
    require(set(players)=={"ok","count","statements"} and set(business)=={"ok","statement"}, "Unexpected statement fields")
    sync.parse(players, "player")
    sync.validate_row(business["statement"])
    require(isinstance(d["player-contacts.json"]["entries"],list),"Contacts schema")

def check_home(root=ROOT):
    """The Home preference never crosses into transactional pages or their controllers."""
    routes=dict(ROUTE_RE.findall((root/"player-routes.js").read_text(encoding="utf-8")))
    require(routes.get("home")=="./" and routes.get("contracts")=="board.html","Home and Contracts routes")
    pages={}
    for name in page_roots(root):
        page=Page()
        page.feed((root/name).read_text(encoding="utf-8"))
        pages[name]=[local_path(ref) for ref in page.refs]
        require(pages[name].count("home.js")==int(name=="index.html"),"Home script outside its single root")
    home=pages["index.html"]
    require("board.js" in pages["board.html"] and "purchases.js" in pages["purchases.html"],"Missing board controller")
    require(not set(home).intersection({"board.js","purchases.js","purchase-results.js","contract-log-submissions.js"}),
            "Transaction code on Home")
    for asset in ("player-shell.js","hub-data.js","news-feed.js","statements.js","warden-api.js"):
        require(asset in home and home.index(asset)<home.index("home.js"),"Home dependency: "+asset)
    require(all(asset in home and home.index(asset)<home.index("home.js")
                for asset in ("project-status.js","research-catalog.js")), "Missing Home project dependency")
    scenes=lambda links: [f for f in links if f and f.startswith("between-sessions-data") and f.endswith(".js")]
    released=scenes(pages["between-sessions.html"])
    require(released and scenes(home)==released[-1:],"Home must use the latest approved scene bundle")
    for file in {ref for refs in pages.values() for ref in refs if ref and ref.endswith(".js") and ref!="home.js"}:
        if file=="research.js":
            require(all(file not in refs for page,refs in pages.items() if page!="research.html"),
                    "Research attribution must remain isolated from buyers")
            continue
        require("thehub.home.character" not in (root/file).read_text(encoding="utf-8"),
                "Unexpected Home preference reader: "+file)

def check(root=ROOT):
    graph,inline=release_graph(root)
    check_home(root)
    for name in graph:
        if name.endswith(".js"):
            subprocess.run(["node","--check",str(root/name)],check=True)
    count=0
    for name,scripts in inline.items():
        for i,script in enumerate(scripts,1):
            if not script.strip():
                continue
            result=subprocess.run(["node","--check","-"],input=script,text=True,capture_output=True)
            if result.returncode:
                raise ValueError(f"{name}: inline script {i} syntax error\n{result.stderr}")
            count+=1
    validate_snapshots(root)
    print(f"PASS: {len(page_roots(root))} active entry pages, {len(graph)} release assets, {count} inline scripts and {len(PUBLIC_DATA)} public data snapshots.")
    return graph

if __name__=="__main__":
    check()
