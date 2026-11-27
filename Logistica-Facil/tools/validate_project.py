#!/usr/bin/env python3
"""Valida referências locais, JSON e arquivos listados no pré-cache."""
from pathlib import Path
from html.parser import HTMLParser
import json, re, sys
ROOT=Path(__file__).resolve().parents[1]
class Refs(HTMLParser):
    def __init__(self): super().__init__(); self.refs=[]
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        for k in ('href','src'):
            v=a.get(k)
            if v: self.refs.append(v)
errors=[]
for page in ROOT.rglob('*.html'):
    parser=Refs(); parser.feed(page.read_text(encoding='utf-8',errors='replace'))
    for ref in parser.refs:
        if ref.startswith(('https://','http://','mailto:','tel:','data:','#','javascript:')): continue
        local=ref.split('#',1)[0].split('?',1)[0]
        if local and not (page.parent/local).resolve().exists(): errors.append(f'{page.relative_to(ROOT)} -> {ref}')
for name in ('manifest.json','search-index.json'):
    try: json.loads((ROOT/name).read_text(encoding='utf-8'))
    except Exception as e: errors.append(f'{name}: {e}')
sw=(ROOT/'service-worker.js').read_text(encoding='utf-8')
block=sw.split('const PRECACHE_URLS = [',1)[-1].split('];',1)[0]
for ref in re.findall(r"'([^']+)'",block):
    if ref.startswith(('http://','https://')): continue
    if not (ROOT/ref.removeprefix('./')).exists(): errors.append(f'pré-cache -> {ref}')
if errors:
    print('\n'.join(errors)); sys.exit(1)
print(f'OK: {len(list(ROOT.rglob("*.html")))} páginas HTML; referências locais, JSON e pré-cache válidos.')
