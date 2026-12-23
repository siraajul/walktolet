import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { FlatCard } from '@/components/flat-card';
import { FlatMap } from '@/components/flat-map';
import { SearchForm } from '@/components/search-form';
import { area, copyIn, isLanguage, taka } from '@/lib/copy';
import { getFlats } from '@/lib/listings';
import { inArea, searchFrom, searchSamples, toFlatSearch } from '@/lib/search';
import { inBothLanguages } from '@/lib/site';

import styles from './flats.module.css';

export async function generateMetadata({ params, searchParams }: PageProps<'/[lang]/flats'>): Promise<Metadata> {
  const { lang } = await params;
  if (!isLanguage(lang)) return {};
  const copy = copyIn(lang);
  const search = searchFrom(await searchParams);
  // An area is worth its own page in search results. Every other filter is not.
  const path = search.area ? `/flats?area=${encodeURIComponent(search.area)}` : '/flats';
  return {
    title: search.area ? copy.resultsIn(area(lang, search.area)) : copy.resultsTitle,
    alternates: inBothLanguages(lang, path),
    // Any words at all make a page, so search engines should not collect them.
    robots: search.words ? { index: false } : undefined,
  };
}

export default async function FlatsPage({ params, searchParams }: PageProps<'/[lang]/flats'>) {
  const { lang } = await params;
  if (!isLanguage(lang)) notFound();
  const copy = copyIn(lang);
  const search = searchFrom(await searchParams);
  const { flats, source } = await getFlats(toFlatSearch(search));
  const found = inArea(source === 'sample' ? searchSamples(flats, search) : flats, search.area);

  return (
    <div className={styles.page}>
      <div className={styles.list}>
        <h1>{search.area ? copy.resultsIn(area(lang, search.area)) : copy.resultsTitle}</h1>
        <SearchForm language={lang} search={search} />
        {source === 'sample' ? <p className="notice">{copy.sampleNotice}</p> : null}

        {source === 'down' ? (
          <Nothing title={copy.downTitle} body={copy.downBody} />
        ) : found.length ? (
          <>
            <p className="muted">{copy.found(found.length)}</p>
            <div className="grid">
              {found.map((flat) => (
                <FlatCard key={flat.id} flat={flat} language={lang} />
              ))}
            </div>
          </>
        ) : (
          <Nothing title={copy.noneTitle} body={copy.noneBody}>
            <Link className="button quiet" href={`/${lang}/flats`}>
              {copy.clear}
            </Link>
          </Nothing>
        )}
      </div>
      <div className={styles.map}>
        <FlatMap
          label={copy.mapLabel}
          pins={found.map((flat) => ({
            id: flat.id,
            lat: flat.lat,
            lng: flat.lng,
            label: taka(lang, flat.rent),
            name: area(lang, flat.area),
            href: `/${lang}/flats/${flat.id}`,
          }))}
        />
      </div>
    </div>
  );
}

function Nothing({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className={styles.nothing}>
      <h2>{title}</h2>
      <p className="muted">{body}</p>
      {children}
    </div>
  );
}
