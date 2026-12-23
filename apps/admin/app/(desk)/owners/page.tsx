import type { Metadata } from 'next';
import Link from 'next/link';

import { getFlats, getOwners, isOpen, needsCall } from '@/lib/desk';
import { dateOnly } from '@/lib/when';

export const metadata: Metadata = { title: 'Owners' };

export default async function Owners() {
  const [owners, flats] = await Promise.all([getOwners(), getFlats()]);

  const rows = owners
    .map((owner) => {
      const theirs = flats.filter((flat) => flat.ownerId === owner.id);
      return {
        ...owner,
        // Google gives no number, but nobody can list a flat without one.
        phone: owner.phone || theirs[0]?.contact || '',
        open: theirs.filter(isOpen).length,
        rented: theirs.filter((flat) => !isOpen(flat)).length,
        toCall: theirs.filter(needsCall).length,
        total: theirs.length,
      };
    })
    .filter((owner) => owner.total > 0)
    .sort((a, b) => b.toCall - a.toCall || b.total - a.total);

  return (
    <>
      <h1 id="owners">Owners</h1>
      {rows.length === 0 ? (
        <p className="card empty">Nobody has listed a flat yet.</p>
      ) : (
        <div className="scroller" tabIndex={0} role="region" aria-labelledby="owners">
          <table className="owners" aria-labelledby="owners">
            <thead>
              <tr>
                <th scope="col">Owner</th>
                <th scope="col">Phone</th>
                <th scope="col">On the map</th>
                <th scope="col">To ring about</th>
                <th scope="col">Rented</th>
                <th scope="col">Joined</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((owner) => (
                <tr key={owner.id}>
                  <th scope="row">
                    <Link href={`/flats?search=${encodeURIComponent(owner.name || owner.phone)}`}>
                      {owner.name || 'No name'}
                    </Link>
                  </th>
                  <td>
                    <a href={`tel:${owner.phone}`}>{owner.phone}</a>
                  </td>
                  <td>{owner.open}</td>
                  <td>{owner.toCall}</td>
                  <td>{owner.rented}</td>
                  <td>{dateOnly(owner.joinedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
