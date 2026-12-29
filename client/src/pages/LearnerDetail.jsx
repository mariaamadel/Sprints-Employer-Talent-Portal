import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge, AvailabilityBadge, STATUS_LABELS } from '../components/StatusBadge.jsx';
import { Loading, ErrorBanner } from '../components/AsyncState.jsx';
import { fetchLearner, updateLearnerStatus, createInterviewRequest } from '../api/client.js';

const EMPLOYER_ID = 'EMP-001';

export default function LearnerDetail() {
  const { learnerId } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState('new');
  const [note, setNote] = useState('');
  const [statusMessage, setStatusMessage] = useState(null);
  const [role, setRole] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const [requestResult, setRequestResult] = useState(null);
  const [requestError, setRequestError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchLearner(learnerId, { signal: controller.signal })
      .then((payload) => {
        setProfile(payload);
        setStatus(payload.learner.status);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });
    return () => controller.abort();
  }, [learnerId]);

  async function handleStatusSubmit(event) {
    event.preventDefault();
    setStatusMessage(null);
    try {
      const payload = await updateLearnerStatus(learnerId, { status, note });
      setProfile((current) => ({ ...current, learner: { ...current.learner, ...payload.learner } }));
      setStatusMessage(`Status saved as ${STATUS_LABELS[payload.learner.status] || payload.learner.status}.`);
      setNote('');
    } catch (err) {
      setStatusMessage(`Could not save: ${err.message}`);
    }
  }

  async function handleRequestSubmit(event) {
    event.preventDefault();
    setRequestError(null);
    setRequestResult(null);
    try {
      const payload = await createInterviewRequest({
        learnerId,
        employerId: EMPLOYER_ID,
        role,
        message: requestMessage,
      });
      setRequestResult(payload.interviewRequest);
      setProfile((current) => ({
        ...current,
        learner: { ...current.learner, status: 'interviewing' },
      }));
      setRole('');
      setRequestMessage('');
    } catch (err) {
      setRequestError(err);
    }
  }

  if (loading) return <Loading label="Loading profile" />;
  if (error) return <ErrorBanner error={error} />;
  if (!profile) return null;

  const { learner, projects } = profile;

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to="/">Dashboard</Link> / {learner.fullName}
      </p>

      <section className="panel profile-head">
        <div>
          <h1>{learner.fullName}</h1>
          <p className="profile-head__meta">
            {learner.learnerId} · {learner.primaryTrack} · source row {learner.sourceRow}
          </p>
          <div className="profile-head__badges">
            <StatusBadge status={learner.status} />
            <AvailabilityBadge code={learner.availabilityCode} label={learner.availabilityStatus} />
          </div>
        </div>
        <dl className="score-row score-row--large">
          <div>
            <dt>Grader score</dt>
            <dd>{learner.aiGraderScore.toFixed(1)}</dd>
          </div>
          <div>
            <dt>Sprint completion</dt>
            <dd>{learner.sprintCompletionRate}%</dd>
          </div>
        </dl>
      </section>

      <div className="two-column">
        <section className="panel">
          <h2>Skills</h2>
          <ul className="tag-list">
            {learner.skills.map((skill) => (
              <li key={skill} className="tag">
                {skill}
              </li>
            ))}
          </ul>

          <h2>Portfolio projects</h2>
          {projects.length === 0 && <p>No project records are attached to this learner.</p>}
          <ul className="project-list">
            {projects.map((project) => (
              <li key={project.projectId}>
                <h3>{project.title}</h3>
                <p>{project.summary}</p>
                <p className="project-list__stack">{project.stack.join(' · ')}</p>
                {project.source === 'derived-template' && (
                  <p className="project-list__note">
                    Sample project record generated at seeding time from the learner track.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>

        <div className="stack">
          <section className="panel">
            <h2>Candidate status</h2>
            <form className="stack" onSubmit={handleStatusSubmit}>
              <div className="field">
                <label htmlFor="status">Pipeline stage</label>
                <select id="status" value={status} onChange={(event) => setStatus(event.target.value)}>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="note">Note for the record</label>
                <input id="note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional" />
              </div>
              <button type="submit" className="button">
                Save status
              </button>
              {statusMessage && <p className="form-message">{statusMessage}</p>}
            </form>
          </section>

          <section className="panel">
            <h2>Request an interview</h2>
            <form className="stack" onSubmit={handleRequestSubmit}>
              <div className="field">
                <label htmlFor="role">Role</label>
                <input
                  id="role"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  placeholder="Backend engineer, Cairo"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="message">Message to the talent team</label>
                <textarea
                  id="message"
                  rows="3"
                  value={requestMessage}
                  onChange={(event) => setRequestMessage(event.target.value)}
                />
              </div>
              <button type="submit" className="button">
                Send interview request
              </button>
              {requestError && <p className="form-message form-message--error">{requestError.message}</p>}
              {requestResult && (
                <p className="form-message">
                  Request {requestResult.requestId} created for {requestResult.role}. The learner is now marked
                  interviewing.
                </p>
              )}
            </form>
          </section>

          <section className="panel panel--muted">
            <h2>Status history</h2>
            {learner.statusHistory.length === 0 && <p>No changes recorded yet.</p>}
            <ul className="history">
              {learner.statusHistory
                .slice()
                .reverse()
                .map((entry) => (
                  <li key={`${entry.at}-${entry.status}`}>
                    <strong>{STATUS_LABELS[entry.status] || entry.status}</strong>
                    <span>{new Date(entry.at).toLocaleString()}</span>
                    {entry.note && <span>{entry.note}</span>}
                  </li>
                ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
