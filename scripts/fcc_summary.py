"""Keep only state aggregates from the FCC fixed broadband geography release."""
import csv
import io
import json
import re
import zipfile
from tempfile import TemporaryFile
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, build_opener, urlopen

from fcc_editions import NoRedirect, ROOT, read_json
from fcc_states import BASE

TARGET = ROOT / 'web/sources/fcc-summary.json'
GROUP = 'Summary by Geography Type - Other Geographies'


def download(fid, headers, handle):
    url = BASE.split('listAvailabilityData')[0] + 'downloadFile/availability/' + str(int(fid))
    try:
        stream = build_opener(NoRedirect).open(Request(url, headers=headers), timeout=65)
    except HTTPError as exc:
        if exc.code not in (301, 302, 303, 307, 308):
            raise
        location = exc.headers['Location']
        if urlsplit(location).scheme != 'https':
            raise ValueError('insecure redirect')
        # Start a new request with none of the FCC credentials.
        stream = urlopen(location, timeout=65)
    with stream:
        while chunk := stream.read(512 * 1024):
            handle.write(chunk)
            if handle.tell() > 125_000_000:
                raise ValueError('oversized file')
    handle.seek(0)


def states(handle):
    records = []
    with zipfile.ZipFile(handle) as archive:
        for part in archive.infolist():
            if not part.filename.lower().endswith('.csv') or part.file_size > 650_000_000:
                continue
            with archive.open(part) as raw:
                rows = csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig', newline=''))
                print('FCC geography columns', rows.fieldnames[:30])
                for i, row in enumerate(rows):
                    if i == 0:
                        print('FCC aggregate dimensions', [str(x)[:50] for x in list(row.values())[:13]])
                    if any(str(v).lower().strip() in ('state', 'states') for v in row.values()) or (
                            'state' in part.filename.lower() and 'county' not in part.filename.lower()):
                        records.append(row)
                        if len(records) > 20000:
                            raise ValueError('unexpected state dimensions')
    return records


def refresh(dates, headers):
    release = max(r['as_of'] for r in dates if r['type'].lower() == 'availability')
    if TARGET.exists() and json.loads(TARGET.read_text())['release'] == release:
        return
    query = urlencode({'category':'Summary', 'subcategory':GROUP, 'technology_type':'Fixed Broadband'})
    payload = read_json(BASE + release + '?' + query, headers)
    files = [r for r in payload['data'] if r['category'] == 'Summary' and r['subcategory'] == GROUP]
    print('FCC fixed geography files', [(f.get('file_name'),f.get('record_count')) for f in files[:6]])
    if len(files) != 1:
        raise ValueError('expected one fixed geography summary')
    with TemporaryFile() as handle:
        download(files[0]['file_id'], headers, handle)
        rows = states(handle)
    if len(rows) < 50:
        raise ValueError('missing states')
    tmp = TARGET.with_suffix('.tmp')
    tmp.write_text(json.dumps({'release':release, 'rows':rows}, separators=(',', ':'))+'\n')
    tmp.replace(TARGET)
    print('Validated FCC geography data', len(rows), 'state rows')
