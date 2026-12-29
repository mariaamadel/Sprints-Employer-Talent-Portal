import { Link } from 'react-router-dom';
import { StatusBadge, AvailabilityBadge } from './StatusBadge.jsx';

// Sprint 5: a presentational functional component. It receives a learner and
// renders it, so the dashboard list stays free of markup detail.
export default function LearnerCard({ learner }) {
  return (
    <article className="card">
      <header className="card__header">
        <div>
          <h3 className="card__name">
            <Link to={`/learners/${learner.learnerId}`}>{learner.fullName}</Link>
          </h3>
          <p className="card__meta">
            {learner.learnerId} · {learner.primaryTrack}
          </p>
        </div>
        <StatusBadge status={learner.status} />
      </header>

      <dl className="score-row">
        <div>
          <dt>Grader score</dt>
          <dd>{learner.aiGraderScore.toFixed(1)}</dd>
        </div>
        <div>
          <dt>Completion</dt>
          <dd>{learner.sprintCompletionRate}%</dd>
        </div>
        <div>
          <dt>Skill match</dt>
          <dd>{learner.matchScore === null || learner.matchScore === undefined ? 'n/a' : learner.matchScore}</dd>
        </div>
      </dl>

      <ul className="tag-list" aria-label="Skills">
        {learner.skills.map((skill) => (
          <li key={skill} className="tag">
            {skill}
          </li>
        ))}
      </ul>

      <footer className="card__footer">
        <AvailabilityBadge code={learner.availabilityCode} label={learner.availabilityStatus} />
        <Link className="card__link" to={`/learners/${learner.learnerId}`}>
          View profile
        </Link>
      </footer>
    </article>
  );
}
