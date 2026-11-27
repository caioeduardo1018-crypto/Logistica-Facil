#!/usr/bin/env python3
"""Regenera search-index.json do Logística Fácil sem dependências externas."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
SKIP = {"buscar.html", "meu-conteudo/index.html"}

class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip_depth = 0
        self.title_parts = []
        self.in_title = False
        self.description = ""
        self.in_meta = False
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in {"script", "style", "nav", "footer", "header", "button", "select", "textarea", "noscript"}:
            self.skip_depth += 1
        if tag == "title": self.in_title = True
        if tag == "meta" and attrs.get("name", "").lower() == "description":
            self.description = attrs.get("content", "")
    def handle_endtag(self, tag):
        if tag == "title": self.in_title = False
        if tag in {"script", "style", "nav", "footer", "header", "button", "select", "textarea", "noscript"} and self.skip_depth:
            self.skip_depth -= 1
    def handle_data(self, data):
        if self.in_title: self.title_parts.append(data)
        if not self.skip_depth: self.parts.append(data)

def category_for(path):
    if path.startswith("conteudos/"): return "Conteúdo"
    if path.startswith("ferramentas/navegador/"): return "Laboratório"
    if path.startswith("ferramentas/") or path.startswith("produtividade/") or path.startswith("base-operacional/"): return "Ferramenta"
    if path.startswith("consulta/"): return "Consulta"
    if path.startswith("estudos/"): return "Estudos"
    return "Conteúdo"

items = []
for file in sorted(ROOT.rglob("*.html")):
    rel = file.relative_to(ROOT).as_posix()
    if rel in SKIP: continue
    parser = TextExtractor()
    parser.feed(file.read_text(encoding="utf-8", errors="replace"))
    title = re.sub(r"\s+", " ", " ".join(parser.title_parts)).replace("| Logística Fácil", "").strip()
    content = re.sub(r"\s+", " ", " ".join(parser.parts)).strip()
    words = re.findall(r"[\wÀ-ÿ]+", f"{title} {parser.description}", flags=re.UNICODE)
    keywords = list(dict.fromkeys(word for word in words if len(word) > 2))
    items.append({
        "id": rel, "title": title or file.stem.replace("-", " ").title(),
        "url": rel, "category": category_for(rel),
        "description": parser.description or content[:180],
        "keywords": keywords, "content": content[:12000]
    })

payload = {"version": 1, "generatedAt": __import__("datetime").date.today().isoformat(), "items": items}
(ROOT / "search-index.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Índice atualizado: {len(items)} páginas em search-index.json")
