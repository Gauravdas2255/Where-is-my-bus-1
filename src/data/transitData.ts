import { CityId, StopLocation } from '../types/transit';

export interface CityMeta {
  id: CityId;
  name: string;
  nameHi: string;
  center: [number, number];
  zoom: number;
}

export const CITIES: Record<CityId, CityMeta> = {
  jharkhand: {
    id: 'jharkhand',
    name: 'Ranchi · Tata · Kolhan',
    nameHi: 'राँची · टाटा · कोल्हान',
    center: [22.96, 85.82],
    zoom: 9,
  },
};

export const INITIAL_STOPS: StopLocation[] = [
  // Ranchi – Tata Corridor
  {
    id: 'ranchi',
    cityId: 'jharkhand',
    name: 'Ranchi',
    nameHi: 'राँची',
    code: 'RNC',
    lat: 23.3522,
    lng: 85.3347,
    landmark: 'Khadgarha Bus Stand',
    landmarkHi: 'खादगढ़ा बस स्टैंड',
  },
  {
    id: 'bundu',
    cityId: 'jharkhand',
    name: 'Bundu',
    nameHi: 'बुंडू',
    code: 'BND',
    lat: 23.1755,
    lng: 85.5766,
    landmark: 'Bundu NH-33 Bus Stand',
    landmarkHi: 'बुंडू NH-33 बस स्टैंड',
  },
  {
    id: 'tamar',
    cityId: 'jharkhand',
    name: 'Tamar',
    nameHi: 'तमाड़',
    code: 'TMR',
    lat: 23.0472,
    lng: 85.6476,
    landmark: 'Tamar More Highway Stop',
    landmarkHi: 'तमाड़ मोड़ हाईवे स्टॉप',
  },
  {
    id: 'chandil',
    cityId: 'jharkhand',
    name: 'Chandil',
    nameHi: 'चांडिल',
    code: 'CND',
    lat: 22.9577,
    lng: 86.0598,
    landmark: 'Chandil Chowk',
    landmarkHi: 'चांडिल चौक',
  },
  {
    id: 'tata',
    cityId: 'jharkhand',
    name: 'Tata (Jamshedpur)',
    nameHi: 'टाटा (जमशेदपुर)',
    code: 'TAT',
    lat: 22.8046,
    lng: 86.2029,
    landmark: 'Mango / Sakchi Bus Terminal',
    landmarkHi: 'मानगो / साकची बस टर्मिनल',
  },

  // Tata – Chaibasa Corridor
  {
    id: 'hata',
    cityId: 'jharkhand',
    name: 'Hata',
    nameHi: 'हाता',
    code: 'HAT',
    lat: 22.6461,
    lng: 86.1782,
    landmark: 'Hata Chowk NH-220',
    landmarkHi: 'हाता चौक NH-220',
  },
  {
    id: 'rajnagar',
    cityId: 'jharkhand',
    name: 'Rajnagar',
    nameHi: 'राजनगर',
    code: 'RJN',
    lat: 22.6164,
    lng: 86.011,
    landmark: 'Rajnagar More',
    landmarkHi: 'राजनगर मोड़',
  },
  {
    id: 'chaibasa',
    cityId: 'jharkhand',
    name: 'Chaibasa',
    nameHi: 'चाईबासा',
    code: 'CBS',
    lat: 22.5513,
    lng: 85.8042,
    landmark: 'Chaibasa Central Bus Stand',
    landmarkHi: 'चाईबासा सेंट्रल बस स्टैंड',
  },

  // Tata – Saraikela Corridor
  {
    id: 'adityapur',
    cityId: 'jharkhand',
    name: 'Adityapur',
    nameHi: 'आदित्यपुर',
    code: 'ADT',
    lat: 22.785,
    lng: 86.1536,
    landmark: 'Adityapur NIT More',
    landmarkHi: 'आदित्यपुर NIT मोड़',
  },
  {
    id: 'gamharia',
    cityId: 'jharkhand',
    name: 'Gamharia',
    nameHi: 'गम्हरिया',
    code: 'GMH',
    lat: 22.8152,
    lng: 86.0853,
    landmark: 'Gamharia Bazaar',
    landmarkHi: 'गम्हरिया बाज़ार',
  },
  {
    id: 'kandra',
    cityId: 'jharkhand',
    name: 'Kandra',
    nameHi: 'कांड्रा',
    code: 'KND',
    lat: 22.8511,
    lng: 86.0268,
    landmark: 'Kandra Junction More',
    landmarkHi: 'कांड्रा जंक्शन मोड़',
  },
  {
    id: 'saraikela',
    cityId: 'jharkhand',
    name: 'Saraikela',
    nameHi: 'सरायकेला',
    code: 'SRK',
    lat: 22.6993,
    lng: 85.9289,
    landmark: 'Saraikela Bus Stand',
    landmarkHi: 'सरायकेला बस स्टैंड',
  },
];




