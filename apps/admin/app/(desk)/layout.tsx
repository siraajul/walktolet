import Link from 'next/link';

import { NavLink } from '@/components/nav-link';
import { signOut } from '@/lib/actions';
import { whoIsIn } from '@/lib/desk';

export default async function DeskLayout({ children }: LayoutProps<'/'>) {
  const { email } = await whoIsIn();

  return (
    <>
      <a className="skip" href="#page">
        Skip to the page
      </a>
      <header className="bar">
        <div className="wrap">
          <Link href="/" className="logo">
            WalkToLet <span>admin</span>
          </Link>
          <nav>
            <NavLink href="/">Overview</NavLink>
            <NavLink href="/flats">Flats</NavLink>
            <NavLink href="/owners">Owners</NavLink>
            <NavLink href="/record">Record</NavLink>
          </nav>
          <form action={signOut} className="who">
            <span>{email}</span>
            <button>Sign out</button>
          </form>
        </div>
      </header>
      <main id="page" className="wrap">
        {children}
      </main>
    </>
  );
}
