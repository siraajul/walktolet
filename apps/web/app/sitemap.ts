import type { MetadataRoute } from 'next';

import { getFlats } from '@/lib/listings';
import { siteUrl } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { flats, source } = await getFlats();
  const paths = ['', '/flats', ...(source === 'live' ? flats.map((flat) => `/flats/${flat.id}`) : [])];
  return paths.map((path) => ({
    url: `${siteUrl}/en${path}`,
    alternates: { languages: { en: `${siteUrl}/en${path}`, bn: `${siteUrl}/bn${path}` } },
  }));
}
