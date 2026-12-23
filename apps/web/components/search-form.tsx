import { AREAS } from '@walktolet/core/areas';
import { BUDGET_STOPS } from '@walktolet/core/filters';
import Form from 'next/form';
import Link from 'next/link';

import { area, copyIn, type Language, taka } from '@/lib/copy';
import type { Search } from '@/lib/search';

import styles from './search-form.module.css';

const TENANTS = ['any', 'family', 'bachelor'] as const;

/** The front door: one box for whatever somebody would say out loud. */
export function QuickSearch({ language }: { language: Language }) {
  const copy = copyIn(language);
  const flats = `/${language}/flats`;
  const picks = [
    ...['Mirpur', 'Dhanmondi', 'Uttara'].map((name) => ({ href: `${flats}?area=${name}`, text: area(language, name) })),
    { href: `${flats}?beds=2&rent=20000`, text: copy.pickBudget(taka(language, 20000)) },
    { href: `${flats}?who=bachelor`, text: copy.pickBachelor },
    { href: `${flats}?advance=low`, text: copy.pickAdvance },
  ];
  return (
    <div className={styles.quick}>
      <Form action={flats} role="search" className={styles.box}>
        <input type="search" name="q" maxLength={100} aria-label={copy.searchLabel} placeholder={copy.searchHint} />
        <button className="button ink">{copy.search}</button>
      </Form>
      <ul>
        {picks.map(({ href, text }) => (
          <li key={href}>
            <Link href={href}>{text}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A plain GET form: the address bar is the state, and it works without script. */
export function SearchForm({ language, search }: { language: Language; search: Search }) {
  const copy = copyIn(language);
  const { filters } = search;
  return (
    <Form
      // Fields keep what was typed, so a changed address needs a fresh form.
      key={JSON.stringify(search)}
      action={`/${language}/flats`}
      role="search"
      className={styles.form}>
      <label className={styles.words}>
        <span>{copy.searchLabel}</span>
        <input type="search" name="q" maxLength={100} defaultValue={search.words} placeholder={copy.searchHint} />
      </label>
      <label>
        <span>{copy.where}</span>
        <select name="area" defaultValue={search.area ?? ''}>
          <option value="">{copy.allDhaka}</option>
          {AREAS.map(({ name }) => (
            <option key={name} value={name}>
              {area(language, name)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{copy.maxRent}</span>
        <select name="rent" defaultValue={filters.maxRent ?? ''}>
          <option value="">{copy.anyBudget}</option>
          {BUDGET_STOPS.map((stop) =>
            stop === null ? null : (
              <option key={stop} value={stop}>
                {taka(language, stop)}
              </option>
            )
          )}
        </select>
      </label>
      <label>
        <span>{copy.who}</span>
        <select name="who" defaultValue={filters.tenantType}>
          {TENANTS.map((tenant) => (
            <option key={tenant} value={tenant}>
              {tenant === 'any' ? copy.anyone : copy[tenant]}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{copy.bedrooms}</span>
        <select name="beds" defaultValue={filters.minBeds}>
          <option value={0}>{copy.any}</option>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {copy.orMore(n)}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.check}>
        <input type="checkbox" name="advance" value="low" defaultChecked={filters.lowAdvance} />
        <span>{copy.lowAdvance}</span>
      </label>
      <button className="button">{copy.search}</button>
    </Form>
  );
}
