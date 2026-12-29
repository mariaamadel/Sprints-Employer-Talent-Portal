import { useCallback, useEffect, useMemo, useState } from 'react';
import SearchForm from '../components/SearchForm.jsx';
import LearnerCard from '../components/LearnerCard.jsx';
import StatCards from '../components/StatCards.jsx';
import Pagination from '../components/Pagination.jsx';
import { Loading, ErrorBanner, EmptyState } from '../components/AsyncState.jsx';
import { fetchStats, searchLearners } from '../api/client.js';

const INITIAL_CRITERIA = {
  skills: '',
  track: '',
  availability: '',
  minScore: '',
  sort: 'relevance',
  q: '',
  page: 1,
};

export default function Dashboard() {
  const [criteria, setCriteria] = useState(INITIAL_CRITERIA);
  const [results, setResults] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statsError, setStatsError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  // The criteria object is serialised so the effect depends on its contents
  // rather than on a new object identity, which is what keeps it from looping.
  const criteriaKey = useMemo(() => JSON.stringify(criteria), [criteria]);

  useEffect(() => {
    const controller = new AbortController();
    fetchStats({ signal: controller.signal })
      .then((payload) => {
        setStats(payload);
        setStatsError(null);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatsError(err);
      });
    return () => controller.abort();
  }, [reloadToken]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    searchLearners(criteria, { signal: controller.signal })
      .then((payload) => {
        setResults(payload);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });

    return () => controller.abort();
  }, [criteriaKey, reloadToken]);

  const handleSearch = useCallback((next) => {
    setCriteria((current) => ({ ...current, ...next }));
  }, []);

  const handlePage = useCallback((page) => {
    setCriteria((current) => ({ ...current, page }));
  }, []);

  const handleRetry = useCallback(() => setReloadToken((token) => token + 1), []);

  const tracks = results?.facets?.tracks || [];
  const availabilityOptions = results?.facets?.availability || [];

  return (
    <div className="page">
      <section className="page__intro">
        <div>
          <h1>Talent dashboard</h1>
          <p>
            Search the verified Sprints cohort, compare grader scores and open a profile to start an interview
            request.
          </p>
        </div>
        {results?.meta && (
          <p className="query-timing">
            {results.meta.matched} of {results.meta.scanned} records matched in {results.meta.queryTimeMs}ms
          </p>
        )}
      </section>

      {statsError && <ErrorBanner error={statsError} onRetry={handleRetry} />}
      <StatCards stats={stats} />

      <section className="panel">
        <h2>Search filters</h2>
        <SearchForm
          tracks={tracks}
          availabilityOptions={availabilityOptions}
          onSearch={handleSearch}
          busy={loading}
        />
      </section>

      <section className="results" aria-live="polite">
        <div className="results__header">
          <h2>Candidate shortlist</h2>
          {results && (
            <Pagination
              page={results.pagination.page}
              totalPages={results.pagination.totalPages}
              totalItems={results.pagination.totalItems}
              onPageChange={handlePage}
            />
          )}
        </div>

        {loading && <Loading label="Loading candidates" />}
        {error && <ErrorBanner error={error} onRetry={handleRetry} />}
        {!loading && !error && results && results.results.length === 0 && (
          <EmptyState title="No candidate matches those filters">
            Widen the skill list, lower the minimum grader score, or clear the track filter.
          </EmptyState>
        )}

        {!loading && !error && results && results.results.length > 0 && (
          <div className="card-grid">
            {results.results.map((learner) => (
              <LearnerCard key={learner.learnerId} learner={learner} />
            ))}
          </div>
        )}
      </section>

      {results?.facets?.topSkills?.length > 0 && (
        <section className="panel panel--muted">
          <h2>Most common skills in this result set</h2>
          <ul className="tag-list">
            {results.facets.topSkills.map((entry) => (
              <li key={entry.skill} className="tag tag--quiet">
                {entry.skill} ({entry.count})
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
