import type { Listing } from './listings';

/**
 * What the API says and hears. The server and all three clients build against
 * this one file, so a change that breaks a client fails its type check.
 */

/** Full addresses, ready to load. */
export type Photo = { full: string; thumb: string };

export type Flat = Listing & { photo?: Photo };

export type FlatSearch = {
  /** Free text in English or Bangla: "2 bed mirpur", "ধানমন্ডি". */
  q?: string;
  tenantType?: Listing['tenantType'];
  maxRent?: number;
  minBeds?: number;
  /** Advance of one month or less. */
  lowAdvance?: boolean;
  /** Nearest first, within `km` when it is given. */
  lat?: number;
  lng?: number;
  km?: number;
  limit?: number;
};

export type Person = {
  id: string;
  name: string;
  /** Empty until they add one. */
  phone: string;
  email: string;
  picture?: string;
  provider: 'email' | 'google';
  createdAt: string;
};

export type Session = { token: string; account: Person };

export type SavedSearch = {
  id: string;
  label: string;
  lat: number;
  lng: number;
  radiusM: number;
  maxRent?: number;
  minBeds?: number;
  tenantType?: Listing['tenantType'];
  createdAt: string;
};

/** Everything that belongs to the person asking. */
export type Mine = {
  account: Person;
  /** Their own, rented ones included. */
  flats: Flat[];
  /** Ids, newest first. */
  saved: string[];
  alerts: SavedSearch[];
};

export type NewFlat = Omit<Listing, 'id' | 'ownerId' | 'status' | 'createdAt' | 'confirmedAt'>;

export type PhotoUpload = { objectKey: string; thumbKey: string; uploadUrl: string; thumbUploadUrl: string };

// The dashboard

export const CHANGES = ['confirmed', 'rented', 'available', 'removed'] as const;
export type Change = (typeof CHANGES)[number];

export type AdminFlat = Listing & { ownerName: string };
export type Owner = { id: string; name: string; phone: string; joinedAt: string };

/** One line of the record of what admins did. */
export type RecordEntry = { id: string; change: Change; title: string; at: string; by: string };
