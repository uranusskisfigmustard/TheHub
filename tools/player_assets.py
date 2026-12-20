"""Generate and verify cache keys for local player scripts and styles."""
import argparse
import hashlib
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REF = re.compile(r'''(<(?:script|link|img)\b[^>]*?\b(?:src|href)=["'])(?:\./)?([\w.-]+\.(?:js|css|svg))(?:\?v=[\w.-]+)?(["'])''', re.I)

def versioned(source, root):
    def replace(m):
        prefix, path, end = m.groups()
        digest = hashlib.sha256((root / path).read_bytes()).hexdigest()[:16]
        return f'{prefix}{path}?v={digest}{end}'
    return REF.sub(replace, source)

def verify(root=ROOT, write=False):
    graph = runpy.run_path(str(ROOT / 'tools/check-production.py'))
    players = set(graph['page_roots'](root)) - set(graph['WARDEN_ROOTS'])
    changes = {}
    for name in sorted(players):
        path = root / name
        source = path.read_text(encoding='utf8')
        after = versioned(source, root)
        if name == 'contacts.html':
            digest = hashlib.sha256()
            for asset in graph['contact_assets'](root):
                digest.update(asset.encode() + b'\0' + hashlib.sha256((root / asset).read_bytes()).digest())
            after, count = re.subn(r'data-art="[0-9a-f]*"', f'data-art="{digest.hexdigest()[:16]}"', after)
            if count != 1:
                raise ValueError('Expected the contact artwork version on contacts.html')
        page = graph['Page']()
        page.feed(after)
        page.close()
        for url in page.refs:
            local = graph['local_path'](url)
            if local and local.endswith(('.js', '.css', '.svg')):
                key = hashlib.sha256((root/local).read_bytes()).hexdigest()[:16]
                if url != f'{local}?v={key}':
                    raise ValueError(f'Review unsupported dependency syntax in {name}')
        if after != source:
            changes[path] = after
    if changes and not write:
        raise ValueError('Stale player asset versions. Run python3 tools/player_assets.py --write for ' +
                         ', '.join(p.name for p in changes))
    for path, after in changes.items():
        path.write_text(after, encoding='utf8')
    print(f'Player cache keys checked on {len(players)} pages. Updated {len(changes)}.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    verify(write=parser.parse_args().write)
