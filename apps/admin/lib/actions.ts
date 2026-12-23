'use server';

import { type Change, CHANGES } from '@walktolet/core/api';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';

import { changeFlat, closeDesk, openDesk, Refused } from './desk';

export type Outcome = { ok: boolean; message: string; at: number } | null;

const DONE: Record<Change, string> = {
  confirmed: 'is confirmed as still free.',
  rented: 'is marked rented and off the map.',
  available: 'is back on the map.',
  removed: 'is removed.',
};

export async function change(_: Outcome, form: FormData): Promise<Outcome> {
  const title = String(form.get('title') ?? 'That flat');
  const wanted = CHANGES.find((one) => one === form.get('change'));
  if (!wanted) return { ok: false, message: 'That did not work.', at: Date.now() };

  let outcome: Outcome = { ok: true, message: `${title} ${DONE[wanted]}`, at: Date.now() };
  try {
    await changeFlat(String(form.get('id') ?? ''), wanted);
  } catch (failure) {
    // A trip to the sign-in page travels as a throw.
    if (failure instanceof Error && 'digest' in failure) throw failure;
    const gone = failure instanceof Refused && failure.status === 404;
    if (!gone) console.error('Could not change a flat:', failure);
    outcome = {
      ok: false,
      message: gone ? `${title} is already gone.` : `${title} was not changed. The server did not accept it.`,
      at: Date.now(),
    };
  }
  refresh();
  return outcome;
}

export async function signIn(_: string | null, form: FormData): Promise<string | null> {
  try {
    await openDesk(String(form.get('email') ?? ''), String(form.get('password') ?? ''));
  } catch (failure) {
    if (failure instanceof Refused) return failure.message;
    console.error('Could not sign in:', failure);
    return 'The server did not answer. Try again in a minute.';
  }
  redirect('/');
}

export async function signOut() {
  await closeDesk();
  redirect('/sign-in');
}
