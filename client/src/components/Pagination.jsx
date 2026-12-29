export default function Pagination({ page, totalPages, totalItems, onPageChange }) {
  if (totalPages <= 1) {
    return <p className="pagination__summary">{totalItems} candidates match</p>;
  }
  return (
    <nav className="pagination" aria-label="Result pages">
      <button
        type="button"
        className="button button--ghost"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
      >
        Previous
      </button>
      <span className="pagination__summary">
        Page {page} of {totalPages}, {totalItems} candidates match
      </span>
      <button
        type="button"
        className="button button--ghost"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
      >
        Next
      </button>
    </nav>
  );
}
