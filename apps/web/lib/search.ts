import type { FlatSearch } from '@walktolet/core/api';
import { AREAS } from '@walktolet/core/areas';
import { type Filters, matchesFilters, NO_FILTERS } from '@walktolet/core/filters';
import { flatsIn } from '@walktolet/core/rents';

import type { Flat } from './listings';

export type Search = { words: string; area: string | null; filters: Filters };
type Query = Record<string, string | string[] | undefined>;

const one = (value: Query[string]) => (Array.isArray(value) ? value[0] : value) ?? '';
const positive = (value: string) => (/^\d{1,7}$/.test(value) ? Number(value) : 0);

/** Reads the address bar. Anything it does not recognise is no filter at all. */
export function searchFrom(query: Query): Search {
  const who = one(query.who);
  return {
    words: one(query.q).trim().slice(0, 100),
    area: AREAS.find((area) => area.name === one(query.area))?.name ?? null,
    filters: {
      ...NO_FILTERS,
      tenantType: who === 'family' || who === 'bachelor' ? who : 'any',
      maxRent: positive(one(query.rent)) || null,
      minBeds: Math.min(positive(one(query.beds)), 20),
      lowAdvance: one(query.advance) === 'low',
    },
  };
}

/** The part the server decides: the words, and every filter but the area. */
export const toFlatSearch = ({ words, filters }: Search): FlatSearch => ({
  q: words || undefined,
  tenantType: filters.tenantType === 'any' ? undefined : filters.tenantType,
  maxRent: filters.maxRent ?? undefined,
  minBeds: filters.minBeds || undefined,
  lowAdvance: filters.lowAdvance || undefined,
});

/** Flats in one of our named areas, which is a rule the app shares. */
export function inArea(flats: Flat[], area: string | null): Flat[] {
  const place = AREAS.find((candidate) => candidate.name === area);
  return flatsIn(flats, place ? { label: place.name, lat: place.lat, lng: place.lng } : null) as Flat[];
}

/** Stands in for the server's search when there are only sample flats. */
export function searchSamples(flats: Flat[], { words, filters }: Search): Flat[] {
  const wanted = words.toLowerCase().split(/\s+/);
  return flats.filter((flat) => {
    const text = `${flat.title} ${flat.area} ${flat.beds} bed ${flat.tenantType}`.toLowerCase();
    return wanted.every((word) => text.includes(word)) && matchesFilters(flat, filters);
  });
}
