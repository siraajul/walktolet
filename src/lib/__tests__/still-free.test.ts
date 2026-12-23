import { type Listing, LISTINGS } from '@/lib/listings';
import { dueForCheck, reportedGone, stillFreePlan } from '@/lib/still-free';

const now = new Date(2026, 11, 23, 15, 0);
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const flat = (patch: Partial<Listing>): Listing => ({ ...LISTINGS[0], status: 'available', ...patch });

it('asks a week after the last confirmation, at ten', () => {
  const [{ at }] = stillFreePlan([flat({ confirmedAt: daysAgo(2) })], now);
  expect([at.getDate(), at.getHours()]).toEqual([28, 10]);
});

it('asks about an overdue flat tomorrow morning, never in the past', () => {
  const [{ at }] = stillFreePlan([flat({ confirmedAt: daysAgo(40) })], now);
  expect([at.getDate(), at.getHours()]).toEqual([24, 10]);
});

it('leaves rented flats alone', () => {
  expect(stillFreePlan([flat({ status: 'rented' })], now)).toEqual([]);
  expect(dueForCheck(flat({ status: 'rented', confirmedAt: daysAgo(40) }), now.getTime())).toBe(false);
});

it('is due after seven days, not six', () => {
  expect(dueForCheck(flat({ confirmedAt: daysAgo(6) }), now.getTime())).toBe(false);
  expect(dueForCheck(flat({ confirmedAt: daysAgo(7) }), now.getTime())).toBe(true);
});

it('drops a gone report once the owner confirms again', () => {
  const gone = { [LISTINGS[0].id]: daysAgo(3) };
  expect(reportedGone(flat({ confirmedAt: daysAgo(5) }), gone)).toBe(true);
  expect(reportedGone(flat({ confirmedAt: daysAgo(1) }), gone)).toBe(false);
  expect(reportedGone(flat({ id: 'other' }), gone)).toBe(false);
});
