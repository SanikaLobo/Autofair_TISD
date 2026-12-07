// Rough centres of Mumbai neighbourhoods, to name a spot on the map without a network lookup.
export const AREAS: Array<[string, number, number]> = [
  ['Bandra station', 19.0544, 72.8406], ['Linking Road, Bandra', 19.0645, 72.8339], ['Andheri station', 19.1197, 72.8468], ['Dadar station', 19.0186, 72.8430],
  ['Juhu beach', 19.0988, 72.8265], ['Gateway of India', 18.9220, 72.8347], ['Marine Drive', 18.9440, 72.8230], ['Phoenix Palladium', 18.9946, 72.8255],
  ['Hiranandani, Powai', 19.1176, 72.9060], ['IIT Bombay', 19.1334, 72.9133], ['Mumbai airport T2', 19.0990, 72.8740], ['Infiniti Mall, Malad', 19.1850, 72.8340],
  ['Colaba', 18.9067, 72.8147], ['Churchgate', 18.9322, 72.8264], ['CST', 18.9402, 72.8356], ['Grant Road', 18.9636, 72.8160],
  ['Byculla', 18.9767, 72.8327], ['Lower Parel', 18.9953, 72.8300], ['Worli', 19.0176, 72.8170], ['Dadar', 19.0176, 72.8562],
  ['Matunga', 19.0270, 72.8570], ['Sion', 19.0390, 72.8619], ['Mahim', 19.0402, 72.8400], ['Dharavi', 19.0380, 72.8538],
  ['Bandra West', 19.0544, 72.8406], ['Bandra Kurla Complex', 19.0660, 72.8680], ['Khar', 19.0710, 72.8370], ['Santacruz', 19.0810, 72.8410],
  ['Kurla', 19.0728, 72.8826], ['Ghatkopar', 19.0860, 72.9080], ['Vile Parle', 19.0990, 72.8440], ['Airport', 19.0896, 72.8656],
  ['Andheri East', 19.1197, 72.8468], ['Andheri West', 19.1360, 72.8300], ['Powai', 19.1176, 72.9060], ['Jogeshwari', 19.1400, 72.8490],
  ['Goregaon', 19.1650, 72.8490], ['Malad', 19.1860, 72.8480], ['Kandivali', 19.2040, 72.8520], ['Borivali', 19.2307, 72.8567],
  ['Mulund', 19.1726, 72.9560], ['Vikhroli', 19.1110, 72.9280], ['Chembur', 19.0620, 72.9000], ['Thane', 19.2183, 72.9781],
];

export const nearestArea = (lat: number, lng: number): string => {
  let best = AREAS[0], bd = Infinity;
  for (const a of AREAS) {
    const d = (a[1] - lat) ** 2 + ((a[2] - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bd) { bd = d; best = a; }
  }
  return best[0];
};

/** Offline place search over the list above (used when the search service can't be reached). */
export const searchAreas = (q: string) => {
  const k = q.trim().toLowerCase();
  if (!k) return [];
  return AREAS.filter(([n]) => n.toLowerCase().includes(k)).slice(0, 8)
    .map(([name, lat, lon]) => ({ name, display_name: `${name}, Mumbai`, lat: String(lat), lon: String(lon) }));
};
