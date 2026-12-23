import type { AdminFlat } from '@walktolet/core/api';
import { takaIn } from '@walktolet/core/format';

import { isOpen, needsCall } from './desk';
import { daysAgo } from './when';

/** What the table shows about a flat, and nothing else, sent to the browser. */
export type FlatRow = {
  id: string;
  title: string;
  area: string;
  rent: string;
  owner: string;
  contact: string;
  confirmed: string;
  state: 'open' | 'call' | 'rented';
};

export const toRow = (flat: AdminFlat): FlatRow => ({
  id: flat.id,
  title: flat.title,
  area: flat.area,
  rent: takaIn('en', flat.rent),
  owner: flat.ownerName,
  contact: flat.contact,
  confirmed: daysAgo(flat.confirmedAt),
  state: !isOpen(flat) ? 'rented' : needsCall(flat) ? 'call' : 'open',
});
