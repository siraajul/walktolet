import type { AdminFlat } from '@walktolet/core/api';
import type { Metadata } from 'next';
import Link from 'next/link';

import { FlatTable } from '@/components/flat-table';
import { getFlats, isOpen, needsCall } from '@/lib/desk';
import { toRow } from '@/lib/row';
import { siteUrl } from '@/lib/site';

export const metadata: Metadata = { title: 'Flats' };

const PER_PAGE = 50;

const VIEWS: { show: string; label: string; has: (flat: AdminFlat) => boolean }[] = [
  { show: '', label: 'All', has: () => true },
  { show: 'open', label: 'On the map', has: isOpen },
  { show: 'call', label: 'To ring', has: needsCall },
  { show: 'rented', label: 'Rented', has: (flat) => !isOpen(flat) },
];

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export default async function Flats({ searchParams }: PageProps<'/flats'>) {
  const query = await searchParams;
  const search = one(query.search).trim();
  const view = VIEWS.find(({ show }) => show === one(query.show)) ?? VIEWS[0];

  const words = search.toLowerCase().split(/\s+/);
  const found = (await getFlats()).filter((flat) => {
    const text = `${flat.title} ${flat.area} ${flat.ownerName} ${flat.contact}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const flats = found.filter(view.has);

  const pages = Math.max(1, Math.ceil(flats.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(one(query.page))) || 1));

  const link = (show: string, to = 1) => {
    const params = new URLSearchParams();
    if (show) params.set('show', show);
    if (search) params.set('search', search);
    if (to > 1) params.set('page', String(to));
    return `/flats${params.size ? `?${params}` : ''}`;
  };

  return (
    <>
      <h1 id="flats">Flats</h1>
      <div className="tools">
        <nav className="views" aria-label="Which flats">
          {VIEWS.map(({ show, label, has }) => (
            <Link key={show} href={link(show)} aria-current={show === view.show ? 'true' : undefined}>
              {label} <b>{found.filter(has).length}</b>
            </Link>
          ))}
        </nav>
        <form className="search" role="search" action="/flats">
          {view.show && <input type="hidden" name="show" value={view.show} />}
          <input
            key={search}
            type="search"
            name="search"
            defaultValue={search}
            placeholder="Title, area, owner or phone"
            aria-label="Search flats"
          />
          <button className="button quiet">Search</button>
        </form>
      </div>

      <FlatTable
        labelledBy="flats"
        rows={flats.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(toRow)}
        siteUrl={siteUrl}
        empty={search ? `No flats match “${search}” here.` : 'No flats here.'}
      />

      {pages > 1 && (
        <nav className="pages" aria-label="Pages">
          {page > 1 && <Link href={link(view.show, page - 1)}>Previous</Link>}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && <Link href={link(view.show, page + 1)}>Next</Link>}
        </nav>
      )}
    </>
  );
}
