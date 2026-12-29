export function Loading({ label = 'Loading' }) {
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBanner({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="state state--error" role="alert">
      <div>
        <strong>That request did not complete.</strong>
        <p>{error.message}</p>
        {Array.isArray(error.details) && (
          <ul>
            {error.details.map((detail) => (
              <li key={`${detail.field}-${detail.problem}`}>
                {detail.field}: {detail.problem}
              </li>
            ))}
          </ul>
        )}
      </div>
      {onRetry && (
        <button type="button" className="button button--ghost" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="state state--empty">
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}
