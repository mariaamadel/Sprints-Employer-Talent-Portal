export default function StatCards({ stats }) {
  if (!stats) return null;
  const items = [
    { label: 'Verified learners', value: stats.totals.learners },
    { label: 'Portfolio projects', value: stats.totals.projects },
    { label: 'Actively interviewing', value: stats.totals.interviewReady },
    { label: 'Average grader score', value: stats.averageGraderScore.toFixed(1) },
    { label: 'Interview requests', value: stats.totals.interviewRequests },
  ];
  return (
    <section className="stat-grid" aria-label="Cohort summary">
      {items.map((item) => (
        <div key={item.label} className="stat">
          <span className="stat__value">{item.value}</span>
          <span className="stat__label">{item.label}</span>
        </div>
      ))}
    </section>
  );
}
