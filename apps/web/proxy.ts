import { type NextRequest, NextResponse } from 'next/server';

/** Every page lives under its language. Without one, follow the browser. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (/^\/(en|bn)(\/|$)/.test(pathname)) return;

  const wants = request.headers.get('accept-language') ?? '';
  const url = request.nextUrl.clone();
  url.pathname = `/${/^bn\b/i.test(wants) ? 'bn' : 'en'}${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next|api|.*\\..*).*)'],
};
