import { distanceMeters, type Place } from '@/lib/listings';

/**
 * Places people in Dhaka travel to every day. Approximate centres: they are
 * for "how far, roughly", and the pin can be placed exactly instead.
 */
export const HUBS: (Place & { bangla: string })[] = [
  { label: 'Dhaka University', bangla: 'ঢাকা বিশ্ববিদ্যালয়', lat: 23.7328, lng: 90.3958 },
  { label: 'BUET', bangla: 'বুয়েট', lat: 23.7266, lng: 90.3927 },
  { label: 'North South University', bangla: 'নর্থ সাউথ বিশ্ববিদ্যালয়', lat: 23.8151, lng: 90.4255 },
  { label: 'BRAC University', bangla: 'ব্র্যাক বিশ্ববিদ্যালয়', lat: 23.7724, lng: 90.4254 },
  { label: 'East West University', bangla: 'ইস্ট ওয়েস্ট বিশ্ববিদ্যালয়', lat: 23.7686, lng: 90.4256 },
  { label: 'Dhaka Medical College', bangla: 'ঢাকা মেডিকেল কলেজ', lat: 23.7257, lng: 90.3976 },
  { label: 'Motijheel', bangla: 'মতিঝিল', lat: 23.733, lng: 90.4172 },
  { label: 'Karwan Bazar', bangla: 'কারওয়ান বাজার', lat: 23.7509, lng: 90.3935 },
  { label: 'Tejgaon', bangla: 'তেজগাঁও', lat: 23.764, lng: 90.402 },
  { label: 'Gulshan 1', bangla: 'গুলশান ১', lat: 23.7806, lng: 90.4163 },
  { label: 'Gulshan 2', bangla: 'গুলশান ২', lat: 23.7947, lng: 90.4144 },
  { label: 'Banani', bangla: 'বনানী', lat: 23.7937, lng: 90.4043 },
];

/** Kilometre limits worth offering. Null is no limit. */
export const WITHIN_KM = [2, 5, 10, null] as const;

/** Straight-line metres to the place someone travels to, or null if not set. */
export function metersToAnchor(spot: { lat: number; lng: number }, anchor: Place | null): number | null {
  return anchor ? distanceMeters(spot.lat, spot.lng, anchor.lat, anchor.lng) : null;
}
