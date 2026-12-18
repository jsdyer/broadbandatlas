import {csvField} from './model.mjs';

// Only road IDs with at least one Mobile Wireless listing are in the source layer.
export function groupOf(row, first, second) {
  if (!first || !second) return 'all';
  const a = row.providers.includes(first);
  const b = row.providers.includes(second);
  return a ? (b ? 'both' : 'first') : (b ? 'second' : 'other');
}

export function nearbyProviders(roads) {
  const counts = new Map(), ids = new Set();
  for (const row of roads) {
    if (ids.has(row.id)) throw Error('Duplicate regional road ID');
    ids.add(row.id);
    for (const provider of new Set(row.providers)) {
      counts.set(provider, (counts.get(provider) ?? 0) + 1);
    }
  }
  return counts;
}

export function compare(roads, first = '', second = '', selected = 'all') {
  if (second && (!first || first === second)) throw Error('Select two different providers');
  const groups = new Map([
    ['all', {label:'All nearby', colour:'#096391', count:roads.length}],
  ]);
  if (second) {
    groups.set('both', {label:'Both listed', colour:'#096391', count:0});
    groups.set('first', {label:first+' without '+second, colour:'#713090', count:0});
    groups.set('second', {label:second+' without '+first, colour:'#006449', count:0});
    groups.set('other', {label:'Neither listed', colour:'#666b76', count:0});
  }
  if (!groups.has(selected)) throw Error('Unknown provider group');
  const matches = roads.filter(row => {
    if (!second) return !first || row.providers.includes(first);
    const key = groupOf(row,first,second);
    groups.get(key).count++;
    return selected === 'all' || selected === key;
  });
  return {first, second, selected, groups, matches, total:roads.length};
}

export function roadCSV(view, meta, region) {
  const {first,second,groups,total,matches} = view;
  const header = ['region','road_id_route','technology','providers','distance_m_approx',
      'provider_a','provider_b','pair_listing','nearby_listed_segments','region_export_date',
      'source_archive_sha256','resource_url','attribution'];
  const lines = [header.join(',')];
  for (const row of matches) {
    const label = second ? groups.get(groupOf(row,first,second)).label : '';
    lines.push([region, row.id, 'Mobile Wireless', row.providers.join(' | '), Math.round(row.metres),
      first,second,label,total, meta.regions[region].fileDate,meta.sha256,meta.source,
      'ISED ISP Roads. Contains information licensed under the Open Government Licence – Canada. https://open.canada.ca/en/open-government-licence-canada'
    ].map(csvField).join(','));
  }
  return lines.join('\r\n')+'\r\n';
}
