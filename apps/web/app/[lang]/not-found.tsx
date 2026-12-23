'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';

import { Lettering, Sign } from '@/components/sign';
import { copyIn } from '@/lib/copy';

export default function NotFound() {
  const language = useParams().lang === 'bn' ? 'bn' : 'en';
  const copy = copyIn(language);
  return (
    <div className="wrap" style={{ display: 'grid', justifyItems: 'center', gap: '1.25rem', paddingBlock: '2rem 6rem', textAlign: 'center' }}>
      <Sign tone="brand">
        <Lettering />
      </Sign>
      <h1>{copy.goneTitle}</h1>
      <p className="muted">{copy.goneBody}</p>
      <Link className="button" href={`/${language}/flats`}>
        {copy.seeAll}
      </Link>
    </div>
  );
}
