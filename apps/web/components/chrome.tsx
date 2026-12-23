import Link from 'next/link';

import { copyIn, type Language } from '@/lib/copy';

import styles from './chrome.module.css';
import { LanguageLink } from './language-link';

export function Header({ language }: { language: Language }) {
  const copy = copyIn(language);
  return (
    <header className={styles.header}>
      <div className={`wrap ${styles.bar}`}>
        <Link href={`/${language}`} className={styles.logo}>
          WalkToLet
        </Link>
        <nav className={styles.links}>
          <Link href={`/${language}/flats`}>{copy.navFlats}</Link>
          <Link href={`/${language}#rents`} className={styles.extra}>
            {copy.navRents}
          </Link>
          <Link href={`/${language}#owners`} className={styles.extra}>
            {copy.navOwners}
          </Link>
          <LanguageLink language={language} label={copy.otherLanguage} />
        </nav>
      </div>
    </header>
  );
}

export function Footer({ language }: { language: Language }) {
  const copy = copyIn(language);
  return (
    <footer className={styles.footer}>
      <div className={`wrap ${styles.foot}`}>
        <p>
          <strong>WalkToLet.</strong> {copy.footer}
        </p>
        <a href="https://www.openstreetmap.org/copyright">{copy.mapData}</a>
      </div>
    </footer>
  );
}
