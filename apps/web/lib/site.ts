export const siteUrl = process.env.SITE_URL ?? 'http://localhost:3000';

/** Both languages of one page, so a search engine offers the right one. */
export const inBothLanguages = (language: string, path = '') => ({
  canonical: `/${language}${path}`,
  languages: { en: `/en${path}`, bn: `/bn${path}`, 'x-default': `/en${path}` },
});

/** Shown when a link is shared: the painted board, unless a flat has its own photo. */
export const preview = '/preview.png';
