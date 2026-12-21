"""Match a reviewed Nova Scotia mainline to the same ISED tiles as the local map."""
from bisect import bisect_right
from collections import defaultdict, deque
from pathlib import Path
import gzip
import json
import math
import re

REFERENCE = Path(__file__).with_name("ns101.json.gz")
ENDS = ((-63.65643, 44.74483), (-66.09901, 43.84161))
STEP = 25


def length(a, b):
    return 111195 * math.hypot((b[0]-a[0])*math.cos(math.radians((a[1]+b[1])/2)), b[1]-a[1])


def reference(source, date):
    """Prepare once from Nova Scotia's 484g-adjn JSON export, after reviewing geometry."""
    graph, offsets = defaultdict(dict), defaultdict(set)
    node = lambda p: tuple(round(v, 5) for v in p)
    for row in json.loads(Path(source).read_text()):
        xy, = row['the_geom']['coordinates']
        a, b = node(xy[0]), node(xy[-1])
        name = row["street"]
        match = re.fullmatch(r'Highway 101 (EB|WB) Exit (\w+) Off Ramp', name)
        if match:
            for n in (a, b):
                offsets[match[1], n].add(match[2])
        if name not in ("Highway 101", "Highway 101 EB", "Highway 101 WB"):
            continue
        if row['rte_no'] != '101' or row['roadclass'] != 'HW' or row['trafficdir'] not in '123':
            raise ValueError("Review mainline attributes")
        if row['trafficdir'] in ('1', '2'):
            graph[a][b] = xy
        if row['trafficdir'] in ('1', '3'):
            graph[b][a] = xy[::-1]

    result = {'date': date}
    for direction, (start, end) in [('WB', ENDS), ('EB', ENDS[::-1])]:
        queue, previous = deque([start]), {start: None}
        while queue:
            a = queue.popleft()
            for b in graph[a]:
                if b not in previous:
                    queue.append(b)
                    previous[b] = a
        chain = [end]
        while chain[-1] != start:
            chain.append(previous[chain[-1]])
        chain.reverse()
        points, signs, dist = [], [], 0
        for a,b in zip(chain, chain[1:]):
            if offsets[direction, a]:
                code, = offsets[direction, a]
                signs.append([round(dist),code])
            for pt in graph[a][b]:
                if points:
                    delta = length(points[-1],pt)
                    if delta < .1:
                        continue
                    dist += delta
                points.append([*pt, dist])
        if not 308000 < dist < 310000 or len(signs) < 28:
            raise ValueError("Review Highway 101 changes")
        result[direction] = dict(exits=signs, line=[[round(x*1e6),round(y*1e6),round(m,2)] for x,y,m in points])
    REFERENCE.write_bytes(gzip.compress(json.dumps(result,separators=(',',':')).encode(),mtime=0))


def road_index(folder, info):
    grid = defaultdict(list)
    for tile in info['tiles']:
        col, row = map(int, tile.split('_'))
        if not (-266 <= col <= -254 and 350 <= row <= 362):
            continue
        with gzip.open(folder / 'NS' / (tile + '.ndjson.gz')) as f:
            for line in f:
                key, providers, xy = json.loads(line)
                names = tuple(sorted(info['providers'][i] for i in providers))
                for i in range(2,len(xy),2):
                    y,x,v,u = xy[i-2:i+2]
                    if x == u and y == v:
                        continue
                    edge = (x,y,u,v,key,names)
                    for a in range((min(x,u)-20)//100,(max(x,u)+20)//100+1):
                        for b in range((min(y,v)-20)//100,(max(y,v)+20)//100+1):
                            grid[a,b].append(edge)
    return grid


def match(point, heading, edges):
    """Absolute heading so both aligned and reversed ISED LineStrings can match."""
    x,y = point
    hx,hy = heading
    closest = {}
    for a,b,c,d,key,names in edges:
        dx,dy = (c-a)*.79,(d-b)*1.112
        px,py = (x-a)*.79,(y-b)*1.112
        norm = dx*dx+dy*dy
        if (hx*dx+hy*dy)**2 < .94**2 * norm * (hx*hx+hy*hy):
            continue
        t = max(0,min(1,(px*dx+py*dy)/norm))
        metres = math.hypot(px-t*dx,py-t*dy)
        if metres <= 12 and (key not in closest or metres < closest[key][0]):
            closest[key] = (metres,key,names)
    if not closest:
        return None,()
    dist,key,names = min(closest.values())
    if any(m < dist+2 and providers != names for m,_,providers in closest.values()):
        return None,()
    return key,names


def sample(route, grid):
    points = route['line']
    chain = [p[2] for p in points]
    def at(station):
        i = max(0,min(len(points)-2, bisect_right(chain,station)-1))
        t = (station-chain[i]) / (chain[i+1]-chain[i])
        return [(a+(b-a)*t)/10 for a,b in zip(points[i][:2], points[i+1][:2])]
    total = round(chain[-1])
    runs, matched = [], 0
    for start in range(0,total,STEP):
        end = min(total,start+STEP)
        mid = (start+end)/2
        x,y = at(mid)
        a,b = at(start),at(end)
        segment, names = match((x,y),((b[0]-a[0])*.79,(b[1]-a[1])*1.112),grid.get((x//100,y//100),()))
        if segment is not None:
            matched += end-start
        if not runs or runs[-1][1] != segment:
            runs.append([start,segment,names,round(y),round(x)])
    if matched < total*.60:
        raise ValueError("Inspect ISED match loss on Highway 101")
    return dict(metres=total,matched=matched,exits=route['exits'],runs=runs)


def publish(site, folder, meta):
    ref = json.loads(gzip.decompress(REFERENCE.read_bytes()))
    info = meta['regions']['NS']
    grid = road_index(folder, info)
    out = dict(source=meta['sha256'],roadDate=ref['date'],issued=info['fileDate'],step=STEP)
    for d in ['WB','EB']:
        out[d] = sample(ref[d],grid)
        print("NS 101",d,out[d]['matched'],"matched metres of",out[d]['metres'])
    (site / 'highway-101' / 'current.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
