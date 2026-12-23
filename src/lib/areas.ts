import { distanceMeters } from '@/lib/listings';

/**
 * Neighbourhood centres, for "where are you looking?" during onboarding.
 *
 * Approximate on purpose: they only decide where the map opens. A listing's
 * own position always comes from the pin its owner dropped.
 */
export type Area = { name: string; bangla: string; lat: number; lng: number };

export const AREAS: Area[] = [
  { name: 'Dhanmondi', bangla: 'ধানমন্ডি', lat: 23.7465, lng: 90.376 },
  { name: 'Mirpur', bangla: 'মিরপুর', lat: 23.8069, lng: 90.3687 },
  { name: 'Uttara', bangla: 'উত্তরা', lat: 23.8759, lng: 90.3795 },
  { name: 'Gulshan', bangla: 'গুলশান', lat: 23.7925, lng: 90.4078 },
  { name: 'Banani', bangla: 'বনানী', lat: 23.7937, lng: 90.4043 },
  { name: 'Mohammadpur', bangla: 'মোহাম্মদপুর', lat: 23.7612, lng: 90.3601 },
  { name: 'Bashundhara', bangla: 'বসুন্ধরা', lat: 23.8193, lng: 90.4312 },
  { name: 'Badda', bangla: 'বাড্ডা', lat: 23.7806, lng: 90.4267 },
  { name: 'Mohakhali', bangla: 'মহাখালী', lat: 23.7778, lng: 90.4015 },
  { name: 'Farmgate', bangla: 'ফার্মগেট', lat: 23.7561, lng: 90.3872 },
  { name: 'Motijheel', bangla: 'মতিঝিল', lat: 23.733, lng: 90.4172 },
  { name: 'Old Dhaka', bangla: 'পুরান ঢাকা', lat: 23.7104, lng: 90.4074 },
];

/** The closest few neighbourhoods to a point, for prefilling an area name. */
export function nearestAreas(lat: number, lng: number, count = 3, withinM = 4000): Area[] {
  return AREAS.map((area) => ({ area, meters: distanceMeters(lat, lng, area.lat, area.lng) }))
    .filter(({ meters }) => meters <= withinM)
    .sort((a, b) => a.meters - b.meters)
    .slice(0, count)
    .map(({ area }) => area);
}
