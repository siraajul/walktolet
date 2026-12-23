'use client';

export default function Broken({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card empty">
      <h1>We can’t load this right now</h1>
      <p>The server did not answer. Nothing was changed.</p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
