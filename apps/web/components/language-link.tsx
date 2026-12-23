'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import type { Language } from '@/lib/copy';

type Props = { language: Language; label: string };

function Switch({ language, label, query }: Props & { query: string }) {
  const router = useRouter();
  const other = language === 'en' ? 'bn' : 'en';
  const href = usePathname().replace(/^\/(en|bn)/, `/${other}`) + (query && `?${query}`);
  return (
    <a
      href={href}
      hrefLang={other}
      lang={other}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        router.push(href, { scroll: false });
      }}>
      {label}
    </a>
  );
}

function WithQuery(props: Props) {
  return <Switch {...props} query={useSearchParams().toString()} />;
}

/** The same page in the other language, filters and all. */
export function LanguageLink(props: Props) {
  return (
    <Suspense fallback={<Switch {...props} query="" />}>
      <WithQuery {...props} />
    </Suspense>
  );
}
