// Distances are metres along the directed NSRN road. Never merge across unknowns.
export const states = ['both', 'first', 'second', 'neither', 'unknown'];
export function group(names, first, second) {
  if (!names.length) return 'unknown';
  return names.includes(first) ? names.includes(second) ? 'both' : 'first'
    : names.includes(second) ? 'second' : 'neither';
}

export function analyse(route, first, second) {
  if (!first || !second || first === second) throw Error('Choose two different providers.');
  const lengths = Object.fromEntries(states.map(s => [s, 0]));
  const spans = [];
  let gap = 0, pairGap = 0, longest = 0, pairLongest = 0;
  route.runs.forEach(([start, key, names, lat, lon], i) => {
    const end = route.runs[i+1]?.[0] ?? route.metres;
    if ((i===0 && start!==0) || end<=start || Boolean(key !== null)!==Boolean(names.length))
      throw Error('Unusable segment');
    const state = group(names, first, second);
    lengths[state] += end-start;
    pairGap = state === 'neither' ? pairGap+end-start : 0;
    gap = state === 'second' || state === 'neither' ? gap+end-start : 0;
    longest = Math.max(gap,longest);
    pairLongest = Math.max(pairGap,pairLongest);
    if (spans.at(-1)?.state !== state) spans.push({start, end, state, key, lat, lon, count:0});
    spans.at(-1).end=end;
    spans.at(-1).count++;
  });
  if (!spans.length || route.metres - lengths.unknown !== route.matched) throw Error('Check road distances.');
  return {lengths,spans,longest,pairLongest};
}

export function changes(previous,current,first,second) {
  if (previous.metres!==current.metres) return null;
  let i=0, j=0, changed=0, uncertain=0;
  while (i<previous.runs.length && j<current.runs.length) {
    const a=previous.runs[i], b=current.runs[j];
    const left=previous.runs[i+1]?.[0] ?? previous.metres;
    const right=current.runs[j+1]?.[0] ?? current.metres;
    const n=Math.min(left,right)-Math.max(a[0],b[0]);
    if (!a[2].length || !b[2].length) uncertain+=n;
    else if (group(a[2],first,second)!==group(b[2],first,second)) changed+=n;
    if (left<=right) i++;
    if (right<=left) j++;
  }
  return {changed,uncertain};
}

export function nearExit(route, station) {
  const before=route.exits.filter(e=>e[0]<=station).at(-1);
  return before ? 'Exit '+before[1]+' + '+distance(station-before[0]) : 'Before exit '+route.exits[0][1];
}
export function distance(n) {
  return n<1000 ? n+' m' : (Math.round(n/10)/100).toFixed(2)+' km';
}

export function signalAtZero(report) {
  if (report?.format!=='Signal Walk 1' || !Array.isArray(report.walks) || report.walks.length!==2)
    throw Error('Choose the JSON report exported by Signal Walk.');
  return report.walks.map(walk=>{
    if(!Array.isArray(walk)) throw Error('Check the report format.');
    let best=null;
    for(const row of walk){
      if(!['LTE','NR'].includes(row?.record) || !['PRIMARY_SERVING','SECONDARY_SERVING'].includes(row.role)
        || !Number.isFinite(row.seconds) || Math.abs(row.seconds)>15
        || !Number.isFinite(row.rsrpDbm) || row.rsrpDbm > -20 || row.rsrpDbm < -160) continue;
      if(!best || Math.abs(row.seconds)<Math.abs(best.seconds)) best=row;
    }
    return best ? best.record+' '+best.rsrpDbm+' dBm at '+best.seconds+' s' : 'No serving measurement within 15 s';
  });
}
