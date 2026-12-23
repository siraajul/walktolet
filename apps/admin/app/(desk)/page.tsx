import { STALE_AFTER_DAYS } from '@walktolet/core/listings';
import { neighbourhoodOf } from '@walktolet/core/rents';
import Link from 'next/link';

import { FlatTable } from '@/components/flat-table';
import { getFlats, isOpen, needsCall } from '@/lib/desk';
import { toRow } from '@/lib/row';
import { siteUrl } from '@/lib/site';

/** Enough to start ringing. The rest are one click away. */
const FIRST_CALLS = 5;

export default async function Overview() {
  const flats = await getFlats();
  const open = flats.filter(isOpen);
  const toCall = open.filter(needsCall);

  const areas = new Map<string, { fresh: number; stale: number }>();
  for (const flat of open) {
    const { label } = neighbourhoodOf({ label: flat.area, lat: flat.lat, lng: flat.lng });
    const count = areas.get(label) ?? { fresh: 0, stale: 0 };
    count[needsCall(flat) ? 'stale' : 'fresh'] += 1;
    areas.set(label, count);
  }
  const rows = [...areas].sort(([, a], [, b]) => b.fresh + b.stale - (a.fresh + a.stale));
  const most = Math.max(1, ...rows.map(([, { fresh, stale }]) => fresh + stale));

  return (
    <>
      <h1>Overview</h1>
      <div className="tiles">
        <Link href="/flats?show=call" className="tile loud">
          <span>Owners to ring</span>
          <strong>{toCall.length}</strong>
          <small>Not confirmed for over {STALE_AFTER_DAYS} days</small>
        </Link>
        <Link href="/flats?show=open" className="tile">
          <span>On the map</span>
          <strong>{open.length}</strong>
          <small>Renters can see these now</small>
        </Link>
        <Link href="/flats?show=rented" className="tile">
          <span>Rented</span>
          <strong>{flats.length - open.length}</strong>
          <small>Hidden from renters</small>
        </Link>
        <Link href="/owners" className="tile">
          <span>Owners</span>
          <strong>{new Set(flats.map((flat) => flat.ownerId)).size}</strong>
          <small>People with a flat listed</small>
        </Link>
      </div>

      <section>
        <div className="head">
          <h2 id="calls">Ring these first</h2>
          {toCall.length > FIRST_CALLS && <Link href="/flats?show=call">See all {toCall.length}</Link>}
        </div>
        <FlatTable
          labelledBy="calls"
          rows={toCall.slice(0, FIRST_CALLS).map(toRow)}
          siteUrl={siteUrl}
          empty="Every flat on the map has been confirmed lately. Nobody to ring."
        />
      </section>

      {rows.length > 0 && (
        <section>
          <h2 id="areas">Flats by area</h2>
          <div className="card">
            <table className="areas" aria-labelledby="areas">
              <thead>
                <tr>
                  <th scope="col">Area</th>
                  <td aria-hidden="true" />
                  <th scope="col">
                    <i className="key fresh" /> Confirmed
                  </th>
                  <th scope="col">
                    <i className="key stale" /> To ring
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([area, { fresh, stale }]) => (
                  <tr key={area}>
                    <th scope="row">{area}</th>
                    <td aria-hidden="true">
                      <div className="stack" style={{ inlineSize: `${((fresh + stale) / most) * 100}%` }}>
                        {fresh > 0 && <i className="fresh" style={{ flexGrow: fresh }} />}
                        {stale > 0 && <i className="stale" style={{ flexGrow: stale }} />}
                      </div>
                    </td>
                    <td>{fresh}</td>
                    <td>{stale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
