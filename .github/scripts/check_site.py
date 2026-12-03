#!/usr/bin/env python3
"""Validate local HTML references for the ABF static website."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import sys

ROOT = Path(__file__).resolve().parents[2]
EXCLUDED = {".git", "_site", "node_modules"}
errors = []

class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.refs = []
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if values.get("id"):
            self.ids.add(values["id"])
        for attr in ("href", "src"):
            value = values.get(attr, "").strip()
            if value:
                self.refs.append(value)

def parse(path):
    parser = PageParser()
    parser.feed(path.read_text(encoding="utf-8"))
    return parser

pages = sorted(p for p in ROOT.rglob("*.html")
               if not any(part in EXCLUDED for part in p.parts))
if not pages:
    errors.append("No HTML pages were found.")

for page in pages:
    parser = parse(page)
    for ref in parser.refs:
        parts = urlsplit(ref)
        if parts.scheme or parts.netloc or ref.startswith(("data:", "mailto:", "tel:", "javascript:")):
            continue
        raw_path = unquote(parts.path)
        target = (ROOT / raw_path.lstrip("/")) if raw_path.startswith("/") else (page.parent / raw_path)
        if not raw_path:
            target = page
        if target.is_dir():
            target = target / "index.html"
        if not target.is_file():
            errors.append(f"{page.relative_to(ROOT)}: missing local target '{ref}'")
            continue
        if parts.fragment and target.suffix.lower() in {".html", ".htm"}:
            target_parser = parse(target)
            if parts.fragment not in target_parser.ids:
                errors.append(f"{page.relative_to(ROOT)}: missing anchor '{parts.fragment}' in '{ref}'")

for required in ("index.html", "auth.html", "style.css", "script.js", "auth.css", "auth.js", "supabase-config.js"):
    if not (ROOT / required).is_file():
        errors.append(f"Required website file is missing: {required}")

if errors:
    print("Website validation failed:")
    for error in errors:
        print(f" - {error}")
    sys.exit(1)

print(f"Website validation passed: checked {len(pages)} HTML page(s) and local references.")
