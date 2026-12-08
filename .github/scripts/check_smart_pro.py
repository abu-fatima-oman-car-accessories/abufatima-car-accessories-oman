from html.parser import HTMLParser
from pathlib import Path
import subprocess
import tempfile

class Scripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_script = False
        self.external = False
        self.current = []
        self.inline = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script":
            self.in_script = True
            self.external = any(k.lower() == "src" for k, _ in attrs)
            self.current = []

    def handle_data(self, data):
        if self.in_script and not self.external:
            self.current.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self.in_script:
            if not self.external:
                code = "".join(self.current).strip()
                if code:
                    self.inline.append(code)
            self.in_script = False
            self.external = False
            self.current = []

html = Path("smart-pro/index.html").read_text(encoding="utf-8")
parser = Scripts()
parser.feed(html)
if not parser.inline:
    raise SystemExit("No inline application script found")
for index, code in enumerate(parser.inline, 1):
    with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8", delete=False) as handle:
        handle.write(code)
        path = handle.name
    result = subprocess.run(["node", "--check", path], text=True, capture_output=True)
    if result.returncode:
        print(result.stdout)
        print(result.stderr)
        raise SystemExit(f"Inline ABF SMART PRO script {index} has a syntax error")
print(f"Validated {len(parser.inline)} inline ABF SMART PRO script(s)")
