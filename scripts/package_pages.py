"""Package only the verified static frontend for Cloudflare Pages Direct Upload."""
from pathlib import Path
import hashlib
import json
import zipfile

root = Path('dist')
report = json.loads(Path('data/pilot/cloudflare-build-check.json').read_text(encoding='utf-8'))
assert report['status'] == 'passed'
output = Path('data/pilot/cloudflare-pages.zip')
with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
    for item in report['files']:
        path = root / item['name']
        data = path.read_bytes()
        assert hashlib.sha256(data).hexdigest() == item['sha256'], 'Dist changed after verification'
        archive.writestr(item['name'], data)
with zipfile.ZipFile(output) as archive:
    assert archive.testzip() is None
    assert 'index.html' in archive.namelist()
print(f'Frontend ZIP verified: {output} ({output.stat().st_size:,} bytes). No PDFs, databases or environment files.')
