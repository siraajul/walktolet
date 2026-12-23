import type { Change } from '@walktolet/core/api';
import type { Metadata } from 'next';

import { getRecord, whoIsIn } from '@/lib/desk';
import { dateAndTime } from '@/lib/when';

export const metadata: Metadata = { title: 'Record' };

const SAID: Record<Change, string> = {
  confirmed: 'confirmed',
  rented: 'marked rented',
  available: 'put back on the map',
  removed: 'removed',
};

export default async function RecordPage() {
  const [entries, me] = await Promise.all([getRecord(), whoIsIn()]);
  return (
    <>
      <h1>Record</h1>
      <p className="lead">The last 200 changes admins made. Nobody can edit this list.</p>
      {entries.length === 0 ? (
        <p className="card empty">No admin has changed a flat yet.</p>
      ) : (
        <ol className="card record">
          {entries.map((entry) => (
            <li key={entry.id}>
              <span>
                {entry.by === me.email ? 'You' : entry.by} {SAID[entry.change]} <strong>{entry.title}</strong>
              </span>
              <time dateTime={entry.at}>{dateAndTime(entry.at)}</time>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
