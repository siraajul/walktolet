import './globals.css';

import { Theme } from '@walktolet/core/colors';
import { themeCss } from '@walktolet/core/css';
import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Hind_Siliguri } from 'next/font/google';

const latin = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-latin' });
// Owners write titles in Bangla too.
const bangla = Hind_Siliguri({ subsets: ['bengali'], weight: ['500', '700'], variable: '--font-bangla' });

export const metadata: Metadata = {
  title: { default: 'WalkToLet admin', template: '%s · WalkToLet admin' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: Theme.light.board,
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${latin.variable} ${bangla.variable}`}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
