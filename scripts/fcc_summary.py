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


TIERS = ("10_1", "25_3", "100_20", "250_25", "1000_100")


def compact(rows):
    data = {}
    for row in rows:
        if row['geography_type'] != 'State' or row['biz_res'] != 'R':
            continue
        area = row['area_data_type']
        if area not in ('Total', 'Urban', 'Rural'):
            continue
        state, tech = row['geography_id'], row['technology']
        units = int(row['total_units'])
        if not re.fullmatch(r'[0-9]{2}', state) or units <= 0:
            raise ValueError('invalid geography')
        scores = [float(row['speed_' + t]) for t in TIERS]
        if any(not 0 <= x <= 1 for x in scores) or scores != sorted(scores, reverse=True):
            raise ValueError('invalid speed shares')
        group = data.setdefault(state, {}).setdefault(area, {'units':units, 'shares':{}})
        if group['units'] != units or tech in group['shares']:
            raise ValueError('inconsistent state summary')
        group['shares'][tech] = scores
    if len(data) < 51 or not all('Any Terrestrial' in areas.get('Total', {}).get('shares', {}) for areas in data.values()):
        raise ValueError('missing states')
    return {'tiers':TIERS, 'states':data}


def states(handle):
    with zipfile.ZipFile(handle) as archive:
        for part in archive.infolist():
            if not part.filename.lower().endswith('.csv') or part.file_size > 650_000_000:
                continue
            with archive.open(part) as raw:
                yield from csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8-sig', newline=''))


def refresh(dates, headers):
    release = max(r['as_of'] for r in dates if r['type'].lower() == 'availability')
    if TARGET.exists() and json.loads(TARGET.read_text())['release'] == release:
        return
    query = urlencode({'category':'Summary', 'subcategory':GROUP, 'technology_type':'Fixed Broadband'})
    payload = read_json(BASE + release + '?' + query, headers)
    files = [r for r in payload['data'] if r['category'] == 'Summary' and r['subcategory'] == GROUP]
    if len(files) != 1:
        raise ValueError('expected one fixed geography summary')
    with TemporaryFile() as handle:
        download(files[0]['file_id'], headers, handle)
        summary = compact(states(handle))
    tmp = TARGET.with_suffix('.tmp')
    tmp.write_text(json.dumps({'release':release, **summary}, separators=(',', ':'))+'\n')
    tmp.replace(TARGET)
    print('Validated FCC geography data', len(summary['states']), 'states and territories')
