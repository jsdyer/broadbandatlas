"""Build small, independently readable local map tiles from ISED ISP Roads."""
from collections import defaultdict, Counter
from datetime import datetime, timezone
from functools import lru_cache
import gzip, hashlib, json, math, shutil, sqlite3, struct
from pathlib import Path
from zipfile import ZipFile
from pyproj import Transformer

URL = 'https://ised-isde.canada.ca/app/scr/sittibc/web/api/openData/ISProads_routesFSI.zip'
SOURCE = 'https://open.canada.ca/data/en/dataset/00a331db-121b-445d-b119-35dbbe3eedd9/resource/49dbc541-227e-4462-9bf9-b50f60053e44'


def vertices(blob):
    # Only accept the reviewed 2-D GeoPackage LineString encoding. Reject changes.
    if blob[:3] != b'GP\0' or not blob[3] & 1:
        raise ValueError('Unexpected GeoPackage geometry')
    offset = 8 + (0, 32, 48, 48, 64)[(blob[3] >> 1) & 7]
    order, kind, n = struct.unpack_from('<BII', blob, offset)
    if order != 1 or kind != 2 or n < 2 or len(blob) != offset + 9 + 16*n:
        raise ValueError(f'Unsupported road geometry {kind}, {n}')
    return list(struct.iter_unpack('<dd', blob[offset+9:]))


def tiles(archive, output, regions, work):
    output.mkdir()
    with archive.open('rb') as f:
        digest = hashlib.file_digest(f, 'sha256').hexdigest()
    meta = dict(source=SOURCE, archive=URL, resourcePublished='2026-05-28', sha256=digest, processed=datetime.now(timezone.utc).date().isoformat(), regions={})
    with ZipFile(archive) as z:
        if len(z.namelist()) != len(regions) or set(z.namelist()) != {r+'.gpkg' for r in regions}:
            raise ValueError('Review changed province files')
        for r in regions:
            info=z.getinfo(r+'.gpkg')
            if info.file_size > 5_000_000_000:
                raise ValueError('Unexpectedly large province file')
            p=Path(z.extract(info,work))
            db=sqlite3.connect(p.as_uri()+'?mode=ro&immutable=1',uri=True)
            try:
                record=province(db,output/r)
                record['fileDate']='-'.join(f'{x:02}' for x in info.date_time[:3])
                meta['regions'][r]=record
                print('ISP Roads',r,record['segments'],record['rows'],flush=True)
            finally:
                db.close()
                p.unlink()
    (output/'index.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')))
    return meta


def province(db,folder):
    table='ISProads_routesFSI'
    wkt,=db.execute('select definition from gpkg_spatial_ref_sys join gpkg_geometry_columns using(srs_id) where table_name=?',(table,)).fetchone()
    project=Transformer.from_crs(wkt,4326,always_xy=True)
    tech={x for x, in db.execute(f'select distinct technology from {table}')}
    if tech-{'Mobile Wireless','Satellite','DSL','Coaxial Cable','Fixed Wireless','Fibre to the home'}:
        raise ValueError(f'Review new technology labels {tech}')
    # A single pass stores one short identifier list per road. A second pass
    # projects its first geometry. Check duplicate geometries by digest.
    names={}; roads={}; rows=0
    for key,name,speed,geom in db.execute(f"select road_id_route,name_nom,speed_vitesse,geom from {table} where technology='Mobile Wireless'"):
        if not isinstance(name, str) or not name.strip() or speed is not None or not isinstance(key,int):
            raise ValueError('Review changed mobile fields')
        token=hashlib.blake2s(geom,digest_size=12).digest()
        stored,providers=roads.setdefault(key,(token,set()))
        if stored!=token:
            raise ValueError(f'Differing geometries for {key}')
        providers.add(names.setdefault(name,len(names)))
        rows+=1
    if not roads:
        raise ValueError('Missing mobile coverage')
    # Distinct regional road IDs per provider. Duplicate source rows count once
    # here, even when several brands are listed for the same geographic segment.
    ids = Counter(i for _, providers in roads.values() for i in providers)
    provider_counts = {name: ids[i] for name, i in names.items()}
    folder.mkdir()
    counts=Counter(); pending=defaultdict(list); total=len(roads)
    def flush():
        for tile,lines in pending.items():
            with (folder/(tile+'.part')).open('ab') as f:
                f.writelines(lines)
        pending.clear()
    for key,geom in db.execute(f"select road_id_route,geom from {table} where technology='Mobile Wireless'"):
        pair=roads.pop(key,None)
        if pair is None:
            continue
        x,y=project.transform(*zip(*vertices(geom)),errcheck=True)
        if not (-145<min(x)<=max(x)<-49 and 40<min(y)<=max(y)<85):
            raise ValueError('Road outside Canada bounds')
        tile=f'{math.floor(x[0]*4)}_{math.floor(y[0]*8)}'
        if max(x)-min(x)>.12 or max(y)-min(y)>.06:
            raise ValueError('Long road requires a wider search')
        points=[round(v*100000) for pt in zip(y,x) for v in pt]
        pending[tile].append((json.dumps([key,sorted(pair[1]),points],separators=(',',':'))+'\n').encode())
        counts[tile]+=1
        if len(roads)%25000==0:
            flush()
    flush()
    if roads or sum(counts.values())!=total:
        raise ValueError('Incomplete road export')
    for p in folder.glob('*.part'):
        p.with_suffix('.ndjson.gz').write_bytes(gzip.compress(p.read_bytes(),compresslevel=5,mtime=0))
        p.unlink()
    return dict(providers=list(names),providerSegments=provider_counts,rows=rows,segments=total,tiles=sorted(counts))
