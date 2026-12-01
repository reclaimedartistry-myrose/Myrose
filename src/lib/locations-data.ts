export interface SeedLocation {
  id: string;
  town: string;
  lga: string;
  state: string;
  isAkwaIbom: boolean;
  isDefault: boolean;
  latitude: number;
  longitude: number;
  sortOrder: number;
}

export const NIGERIAN_LOCATIONS: SeedLocation[] = [
  // Primary Market: Akwa Ibom State (Uyo is initial default)
  {
    id: 'loc-uyo',
    town: 'Uyo',
    lga: 'Uyo',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: true,
    latitude: 5.0377,
    longitude: 7.9128,
    sortOrder: 1,
  },
  {
    id: 'loc-eket',
    town: 'Eket',
    lga: 'Eket',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 4.6423,
    longitude: 7.9244,
    sortOrder: 2,
  },
  {
    id: 'loc-ikot-ekpene',
    town: 'Ikot Ekpene',
    lga: 'Ikot Ekpene',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 5.1819,
    longitude: 7.7148,
    sortOrder: 3,
  },
  {
    id: 'loc-oron',
    town: 'Oron',
    lga: 'Oron',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 4.8217,
    longitude: 8.2349,
    sortOrder: 4,
  },
  {
    id: 'loc-abak',
    town: 'Abak',
    lga: 'Abak',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 4.9824,
    longitude: 7.7892,
    sortOrder: 5,
  },
  {
    id: 'loc-etinan',
    town: 'Etinan',
    lga: 'Etinan',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 4.8426,
    longitude: 7.8525,
    sortOrder: 6,
  },
  {
    id: 'loc-itu',
    town: 'Itu',
    lga: 'Itu',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 5.2013,
    longitude: 7.9837,
    sortOrder: 7,
  },
  {
    id: 'loc-ikot-abasi',
    town: 'Ikot Abasi',
    lga: 'Ikot Abasi',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 4.5685,
    longitude: 7.5527,
    sortOrder: 8,
  },
  {
    id: 'loc-mkpat-enin',
    town: 'Mkpat Enin',
    lga: 'Mkpat Enin',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 4.7348,
    longitude: 7.749,
    sortOrder: 9,
  },
  {
    id: 'loc-ibeno',
    town: 'Ibeno',
    lga: 'Ibeno',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 4.5687,
    longitude: 7.9764,
    sortOrder: 10,
  },
  {
    id: 'loc-uruan',
    town: 'Uruan',
    lga: 'Uruan',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 5.0312,
    longitude: 8.0419,
    sortOrder: 11,
  },
  {
    id: 'loc-ibesikpo',
    town: 'Ibesikpo Asutan',
    lga: 'Ibesikpo Asutan',
    state: 'Akwa Ibom',
    isAkwaIbom: true,
    isDefault: false,
    latitude: 4.945,
    longitude: 7.951,
    sortOrder: 12,
  },
  // Other Nigerian Cities & States
  {
    id: 'loc-calabar',
    town: 'Calabar',
    lga: 'Calabar Municipal',
    state: 'Cross River',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 4.9757,
    longitude: 8.3417,
    sortOrder: 20,
  },
  {
    id: 'loc-port-harcourt',
    town: 'Port Harcourt',
    lga: 'Port Harcourt',
    state: 'Rivers',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 4.8156,
    longitude: 7.0498,
    sortOrder: 21,
  },
  {
    id: 'loc-uyo-lagos',
    town: 'Victoria Island',
    lga: 'Eti-Osa',
    state: 'Lagos',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 6.4281,
    longitude: 3.4219,
    sortOrder: 22,
  },
  {
    id: 'loc-ikeja',
    town: 'Ikeja',
    lga: 'Ikeja',
    state: 'Lagos',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 6.6018,
    longitude: 3.3515,
    sortOrder: 23,
  },
  {
    id: 'loc-abuja',
    town: 'Abuja',
    lga: 'Abuja Municipal',
    state: 'FCT',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 9.0765,
    longitude: 7.3986,
    sortOrder: 24,
  },
  {
    id: 'loc-umuahia',
    town: 'Umuahia',
    lga: 'Umuahia North',
    state: 'Abia',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 5.5249,
    longitude: 7.4946,
    sortOrder: 25,
  },
  {
    id: 'loc-enugu',
    town: 'Enugu',
    lga: 'Enugu North',
    state: 'Enugu',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 6.4584,
    longitude: 7.5464,
    sortOrder: 26,
  },
  {
    id: 'loc-benin',
    town: 'Benin City',
    lga: 'Oredo',
    state: 'Edo',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 6.335,
    longitude: 5.6037,
    sortOrder: 27,
  },
  {
    id: 'loc-asaba',
    town: 'Asaba',
    lga: 'Oshimili South',
    state: 'Delta',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 6.2059,
    longitude: 6.6959,
    sortOrder: 28,
  },
  {
    id: 'loc-owerri',
    town: 'Owerri',
    lga: 'Owerri Municipal',
    state: 'Imo',
    isAkwaIbom: false,
    isDefault: false,
    latitude: 5.4836,
    longitude: 7.0333,
    sortOrder: 29,
  },
];

/**
 * Resolves browser GPS coordinates to a general Nigerian town/state label ONLY.
 * Precise coordinates are discarded immediately and never stored or shared.
 */
export function resolveNearestNigerianLocation(lat: number, lng: number): {
  town: string;
  state: string;
  label: string;
  isAkwaIbom: boolean;
} {
  let closest = NIGERIAN_LOCATIONS[0];
  let bestDistSq = Number.POSITIVE_INFINITY;

  for (const loc of NIGERIAN_LOCATIONS) {
    const dLat = lat - loc.latitude;
    const dLng = lng - loc.longitude;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      closest = loc;
    }
  }

  // If coordinates are far outside Nigeria (> ~12 degrees away), default gracefully to Uyo, Akwa Ibom
  if (bestDistSq > 144) {
    return {
      town: 'Uyo',
      state: 'Akwa Ibom',
      label: 'Uyo, Akwa Ibom',
      isAkwaIbom: true,
    };
  }

  return {
    town: closest.town,
    state: closest.state,
    label: `${closest.town}, ${closest.state}`,
    isAkwaIbom: closest.isAkwaIbom,
  };
}

export const AKWA_IBOM_LGAS = [
  'Uyo',
  'Eket',
  'Ikot Ekpene',
  'Oron',
  'Abak',
  'Etinan',
  'Itu',
  'Ikot Abasi',
  'Mkpat Enin',
  'Ibeno',
  'Uruan',
  'Ibesikpo Asutan',
  'Ikono',
  'Essien Udim',
  'Nsit Ibom',
  'Nsit Ubium',
  'Onna',
  'Mbo',
  'Oruk Anam',
  'Ini',
  'Ibiono Ibom',
  'Udung Uko',
  'Urue-Offong/Oruko',
  'Okobo',
  'Esit Eket',
  'Eastern Obolo',
];

export const NIGERIAN_STATES = [
  'Akwa Ibom',
  'Cross River',
  'Rivers',
  'Lagos',
  'FCT',
  'Abia',
  'Delta',
  'Edo',
  'Enugu',
  'Imo',
  'Anambra',
  'Bayelsa',
  'Oyo',
  'Ogun',
  'Kaduna',
  'Kano',
];
