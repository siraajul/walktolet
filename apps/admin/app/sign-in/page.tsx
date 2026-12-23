import type { Metadata } from 'next';

import { SignInForm } from '@/components/sign-in-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function SignIn() {
  return (
    <main className="door">
      <div className="card">
        <h1>
          WalkToLet <span>admin</span>
        </h1>
        <SignInForm />
      </div>
    </main>
  );
}
