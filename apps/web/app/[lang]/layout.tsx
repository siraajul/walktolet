import '../globals.css';

import { themeCss } from '@walktolet/core/css';
import { Theme } from '@walktolet/core/colors';
import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Hind_Siliguri } from 'next/font/google';
import { notFound } from 'next/navigation';

import { Footer, Header } from '@/components/chrome';
import { copyIn, isLanguage, LANGUAGES } from '@/lib/copy';
import { preview, siteUrl } from '@/lib/site';

const latin = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-latin' });
const bangla = Hind_Siliguri({ subsets: ['bengali'], weight: ['500', '700'], variable: '--font-bangla' });

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: Theme.light.brand },
    { media: '(prefers-color-scheme: dark)', color: Theme.dark.canvas },
  ],
};

export function generateStaticParams() {
  return LANGUAGES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  if (!isLanguage(lang)) return {};
  const copy = copyIn(lang);
  return {
    metadataBase: new URL(siteUrl),
    title: { default: copy.siteTitle, template: '%s · WalkToLet' },
    description: copy.siteDescription,
    openGraph: { siteName: 'WalkToLet', type: 'website', locale: lang === 'bn' ? 'bn_BD' : 'en_GB', images: [preview] },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function Layout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!isLanguage(lang)) notFound();
  const copy = copyIn(lang);

  return (
    <html lang={lang} className={`${latin.variable} ${bangla.variable}`} data-scroll-behavior="smooth">
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body>
        <a className="skip" href="#page">
          {copy.skip}
        </a>
        <Header language={lang} />
        <main id="page">{children}</main>
        <Footer language={lang} />
      </body>
    </html>
  );
}
