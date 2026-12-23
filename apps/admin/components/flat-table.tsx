'use client';

import { useActionState, useRef, useState } from 'react';

import { change, type Outcome } from '@/lib/actions';
import type { FlatRow } from '@/lib/row';

const STATE = { open: 'On the map', call: 'Ring owner', rented: 'Rented' } as const;

export function FlatTable({
  rows,
  labelledBy,
  siteUrl,
  empty,
}: {
  rows: FlatRow[];
  labelledBy: string;
  siteUrl: string;
  empty: string;
}) {
  const [outcome, send, pending] = useActionState<Outcome, FormData>(change, null);
  const [leaving, setLeaving] = useState<FlatRow | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const button = (row: FlatRow, to: string, label: string) => (
    <form action={send}>
      <input type="hidden" name="id" value={row.id} />
      <input type="hidden" name="title" value={row.title} />
      <button name="change" value={to} className="small">
        {label}
        <span className="unseen">: {row.title}</span>
      </button>
    </form>
  );

  return (
    <>
      {/* Always in the page, so a screen reader hears it change. */}
      <p role="status" className={`outcome ${outcome && !outcome.ok ? 'bad' : ''}`} key={outcome?.at}>
        {outcome?.message}
      </p>

      {rows.length === 0 ? (
        <p className="card empty">{empty}</p>
      ) : (
        <div className="scroller" tabIndex={0} role="region" aria-labelledby={labelledBy} aria-busy={pending}>
          <table className="flats" aria-labelledby={labelledBy}>
            <thead>
              <tr>
                <th scope="col">Flat</th>
                <th scope="col">Rent</th>
                <th scope="col">Owner</th>
                <th scope="col">Confirmed</th>
                <th scope="col">Status</th>
                <th scope="col">Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    {row.state === 'rented' ? (
                      row.title
                    ) : (
                      <a href={`${siteUrl}/en/flats/${row.id}`} target="_blank" rel="noreferrer">
                        {row.title}
                      </a>
                    )}
                    <small>{row.area}</small>
                  </th>
                  <td>{row.rent}</td>
                  <td>
                    {row.owner} <a href={`tel:${row.contact}`}>{row.contact}</a>
                  </td>
                  <td>{row.confirmed}</td>
                  <td>
                    <span className={`state ${row.state}`}>{STATE[row.state]}</span>
                  </td>
                  <td>
                    <div className="buttons">
                      {row.state === 'rented' ? (
                        button(row, 'available', 'Put back')
                      ) : (
                        <>
                          {button(row, 'confirmed', 'Still free')}
                          {button(row, 'rented', 'Rented')}
                        </>
                      )}
                      <button
                        type="button"
                        className="small danger"
                        onClick={() => {
                          setLeaving(row);
                          dialog.current?.showModal();
                        }}
                      >
                        Remove<span className="unseen">: {row.title}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <dialog ref={dialog} aria-labelledby={`${labelledBy}-remove`}>
        <h1 id={`${labelledBy}-remove`}>Remove this flat?</h1>
        <p>
          <strong>{leaving?.title}</strong>, {leaving?.area}, will be deleted along with its photos. This cannot be
          undone. If it has been let, mark it rented.
        </p>
        <div className="buttons">
          {/* First, so the dialog opens with the harmless answer in focus. */}
          <form method="dialog">
            <button className="button quiet">Keep it</button>
          </form>
          <form action={send} onSubmit={() => dialog.current?.close()}>
            <input type="hidden" name="id" value={leaving?.id ?? ''} />
            <input type="hidden" name="title" value={leaving?.title ?? ''} />
            <button name="change" value="removed" className="button danger">
              Remove flat
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
