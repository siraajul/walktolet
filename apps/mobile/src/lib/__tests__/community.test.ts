import { type BuildingReport, reportsFor, summarise } from '@/lib/buildings';
import { fairness } from '@/lib/fairness';
import { type Flatmate, matchFlatmates, SAMPLE_FLATMATES } from '@/lib/flatmates';
import { type Listing, LISTINGS } from '@/lib/listings';

const flat = (id: string, patch: Partial<Listing>): Listing => ({ ...LISTINGS[5], id, ...patch });

describe('fairness', () => {
  const mirpur = [flat('a', { rent: 20000 }), flat('b', { rent: 21000 }), flat('c', { rent: 22000 })];

  it('compares with the same bedrooms in the same neighbourhood', () => {
    const result = fairness(flat('x', { rent: 17000 }), mirpur)!;
    expect(result).toMatchObject({ verdict: 'below', gap: 4000, area: 'Mirpur' });
  });
  it('calls a small difference usual', () => {
    expect(fairness(flat('x', { rent: 22500 }), mirpur)!.verdict).toBe('usual');
  });
  it('says when it had to look across the city', () => {
    const uttara = flat('x', { area: 'Uttara', lat: 23.8759, lng: 90.3795, rent: 40000 });
    expect(fairness(uttara, mirpur)).toMatchObject({ verdict: 'above', area: null });
  });
  it('stays quiet when there is too little to compare with', () => {
    expect(fairness(flat('x', {}), mirpur.slice(0, 2))).toBeNull();
    expect(fairness(flat('x', { beds: 9 }), mirpur)).toBeNull();
  });
  it('does not compare a flat with itself', () => {
    expect(fairness(mirpur[0], mirpur)).toBeNull();
  });
});

describe('building reports', () => {
  const report = (answers: BuildingReport['answers'], lat = 23.8): BuildingReport => ({
    id: String(Math.random()), lat, lng: 90.4, answers, createdAt: '2026-12-01',
  });
  it('gathers one building and not the one down the road', () => {
    expect(reportsFor([report({}), report({}, 23.8001), report({}, 23.801)], { lat: 23.8, lng: 90.4 })).toHaveLength(2);
  });
  it('goes with the majority, and with the worse answer on a tie', () => {
    expect(summarise([report({ water: 2 }), report({ water: 2 }), report({ water: 0 })])).toEqual([
      { topic: 'water', score: 2, count: 3 },
    ]);
    expect(summarise([report({ gas: 2 }), report({ gas: 0 })])[0].score).toBe(0);
  });
  it('leaves out what nobody answered', () => expect(summarise([report({})])).toEqual([]));
});

describe('matchFlatmates', () => {
  const me: Flatmate = { ...SAMPLE_FLATMATES[4], id: 'me' };
  it('only offers the other side, and the same gender', () => {
    const matches = matchFlatmates(me, SAMPLE_FLATMATES);
    expect(matches.every(({ mate }) => mate.kind === 'seat' && mate.gender === 'men')).toBe(true);
  });
  it('puts the best match first and says why', () => {
    const [best] = matchFlatmates({ ...me, lat: 23.8069, lng: 90.3687 }, SAMPLE_FLATMATES);
    expect(best.mate.id).toBe('f1');
    expect(best).toMatchObject({ score: 5, of: 5, differs: [] });
  });
  it('counts a seat over budget as a difference, whichever side is asking', () => {
    const seat: Flatmate = { ...me, kind: 'seat', rent: 9000 };
    const match = matchFlatmates(seat, SAMPLE_FLATMATES).find(({ mate }) => mate.id === 'f5')!;
    expect(match.differs).toContain('rent');
  });
});
