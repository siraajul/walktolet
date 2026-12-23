'use client';

import { useActionState } from 'react';

import { signIn } from '@/lib/actions';

export function SignInForm() {
  const [problem, send, pending] = useActionState(signIn, null);
  return (
    <form action={send}>
      <label>
        Email
        <input type="email" name="email" autoComplete="username" required />
      </label>
      <label>
        Password
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      <p role="alert">{problem}</p>
      <button className="button" aria-disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
