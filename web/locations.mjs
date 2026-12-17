// All suggestions use the published community file, never an address service.
import { distance } from './model.mjs';

export const fold = value => value.normalize('NFKD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[’‘]/g, "'").replace(/[.,·]/g, ' ').trim().replace(/\s+/g, ' ');

export function communityIndex(rows, regions) {
  const names = new Map(regions);
  return rows.map(([name, region, lat, lon]) => {
    const text = `${name} · ${region} (${lat}, ${lon})`;
    const keys = [name, `${name} ${region}`, `${name} ${names.get(region)}`].map(fold);
    return { keys, text, region, centre: [lat, lon] };
  });
}

export function choices(places, value, region) {
  const term = fold(value);
  const exact = places.filter(place => place.text === value);
  if (exact.length) return exact;
  const matches = places.filter(place => place.keys.includes(term));
  // Only prefer the selected province for a bare name. Never pick arbitrarily
  // between multiple published coordinates in the same province.
  const local = matches.filter(place => place.region === region && place.keys[0] === term);
  return local.length ? local : matches;
}

export function nearbyRegions(places, point, region, radius) {
  const nearest = new Map();
  for (const place of places) {
    if (place.region === region || Math.abs(point[0] - place.centre[0]) > radius / 110) continue;
    const km = distance(point, ...place.centre);
    if (km <= radius && (!nearest.has(place.region) || nearest.get(place.region).km > km)) {
      nearest.set(place.region, { region: place.region, km });
    }
  }
  return [...nearest.values()].sort((a,b) => a.km-b.km).map(item => item.region);
}
