import { distanceMeters } from '@/lib/listings';

/**
 * Someone with a seat to fill, or someone looking for one.
 *
 * Messes in Dhaka are let by the seat and are either for men or for women, so
 * that is not a preference to score: it is the first thing that must match.
 */
export type Flatmate = {
  id: string;
  kind: 'seat' | 'person';
  name: string;
  gender: 'men' | 'women';
  area: string;
  lat: number;
  lng: number;
  /** Rent of the seat, or the most the person will pay. */
  rent: number;
  smoking: boolean;
  hours: 'early' | 'late';
  meals: 'shared' | 'own';
  contact: string;
  createdAt: string;
};

export type Match = {
  mate: Flatmate;
  /** Out of `of`. Shown as counted reasons, never as a mystery percentage. */
  score: number;
  of: number;
  agrees: Reason[];
  differs: Reason[];
};
export type Reason = 'rent' | 'area' | 'smoking' | 'hours' | 'meals';

const NEARBY_M = 3000;

export function matchFlatmates(me: Flatmate, others: Flatmate[]): Match[] {
  return others
    .filter((other) => other.id !== me.id && other.kind !== me.kind && other.gender === me.gender)
    .map((mate) => {
      const [seat, person] = me.kind === 'seat' ? [me, mate] : [mate, me];
      const checks: Record<Reason, boolean> = {
        rent: seat.rent <= person.rent,
        area: distanceMeters(me.lat, me.lng, mate.lat, mate.lng) <= NEARBY_M,
        smoking: me.smoking === mate.smoking,
        hours: me.hours === mate.hours,
        meals: me.meals === mate.meals,
      };
      const reasons = Object.keys(checks) as Reason[];
      const agrees = reasons.filter((reason) => checks[reason]);
      return {
        mate,
        score: agrees.length,
        of: reasons.length,
        agrees,
        differs: reasons.filter((reason) => !checks[reason]),
      };
    })
    .sort((a, b) => b.score - a.score || a.mate.rent - b.mate.rent);
}

/** Development only, like the sample flats: there is no server to ask yet. */
export const SAMPLE_FLATMATES: Flatmate[] = [
  { id: 'f1', kind: 'seat', name: 'Tanvir', gender: 'men', area: 'Mirpur', lat: 23.8069, lng: 90.3687, rent: 5000, smoking: false, hours: 'early', meals: 'shared', contact: '01711000021', createdAt: '2026-12-20' },
  { id: 'f2', kind: 'seat', name: 'Rakib', gender: 'men', area: 'Dhanmondi', lat: 23.7465, lng: 90.376, rent: 8500, smoking: true, hours: 'late', meals: 'own', contact: '01711000022', createdAt: '2026-12-19' },
  { id: 'f3', kind: 'seat', name: 'Nusrat', gender: 'women', area: 'Bashundhara', lat: 23.8193, lng: 90.4312, rent: 9000, smoking: false, hours: 'late', meals: 'shared', contact: '01711000023', createdAt: '2026-12-21' },
  { id: 'f4', kind: 'seat', name: 'Farzana', gender: 'women', area: 'Dhanmondi', lat: 23.748, lng: 90.374, rent: 7000, smoking: false, hours: 'early', meals: 'shared', contact: '01711000024', createdAt: '2026-12-18' },
  { id: 'f5', kind: 'person', name: 'Imran', gender: 'men', area: 'Mohammadpur', lat: 23.7612, lng: 90.3601, rent: 7000, smoking: false, hours: 'early', meals: 'shared', contact: '01711000025', createdAt: '2026-12-22' },
  { id: 'f6', kind: 'person', name: 'Sadia', gender: 'women', area: 'Mirpur', lat: 23.809, lng: 90.367, rent: 6000, smoking: false, hours: 'early', meals: 'own', contact: '01711000026', createdAt: '2026-12-22' },
];
