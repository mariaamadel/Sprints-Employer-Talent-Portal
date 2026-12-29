import { useEffect, useRef, useState } from 'react';
import { Loading, ErrorBanner } from '../components/AsyncState.jsx';
import { fetchEmployer, saveEmployerSettings } from '../api/client.js';

const EMPLOYER_ID = 'EMP-001';

export default function Settings() {
  const [employer, setEmployer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  const companyRef = useRef(null);
  const contactRef = useRef(null);
  const emailRef = useRef(null);
  const industryRef = useRef(null);
  const minScoreRef = useRef(null);
  const digestRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchEmployer(EMPLOYER_ID, { signal: controller.signal })
      .then((payload) => {
        setEmployer(payload.employer);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const payload = await saveEmployerSettings(EMPLOYER_ID, {
        companyName: companyRef.current.value,
        contactName: contactRef.current.value,
        contactEmail: emailRef.current.value,
        industry: industryRef.current.value,
        settings: {
          ...employer.settings,
          minGraderScore: Number(minScoreRef.current.value),
          notifications: { ...employer.settings.notifications, weeklyDigest: digestRef.current.checked },
        },
      });
      setEmployer(payload.employer);
      setMessage('Settings saved.');
    } catch (err) {
      setMessage(`Could not save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading label="Loading employer settings" />;
  if (error) return <ErrorBanner error={error} />;
  if (!employer) return null;

  return (
    <div className="page">
      <section className="page__intro">
        <div>
          <h1>Employer settings</h1>
          <p>These values decide which candidates the dashboard highlights and how the talent team contacts you.</p>
        </div>
      </section>

      <section className="panel">
        <form className="settings-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="companyName">Company</label>
            <input id="companyName" ref={companyRef} defaultValue={employer.companyName} />
          </div>
          <div className="field">
            <label htmlFor="contactName">Main contact</label>
            <input id="contactName" ref={contactRef} defaultValue={employer.contactName} />
          </div>
          <div className="field">
            <label htmlFor="contactEmail">Contact email</label>
            <input id="contactEmail" ref={emailRef} type="email" defaultValue={employer.contactEmail} />
          </div>
          <div className="field">
            <label htmlFor="industry">Industry</label>
            <input id="industry" ref={industryRef} defaultValue={employer.industry} />
          </div>
          <div className="field">
            <label htmlFor="minScore">Minimum grader score to surface</label>
            <input
              id="minScore"
              ref={minScoreRef}
              type="number"
              min="0"
              max="100"
              defaultValue={employer.settings.minGraderScore}
            />
          </div>
          <label className="checkbox">
            <input type="checkbox" ref={digestRef} defaultChecked={employer.settings.notifications.weeklyDigest} />
            <span>Send a weekly shortlist digest</span>
          </label>

          <div className="settings-form__actions">
            <button type="submit" className="button" disabled={saving}>
              {saving ? 'Saving' : 'Save settings'}
            </button>
            {message && <p className="form-message">{message}</p>}
          </div>
        </form>
      </section>

      <section className="panel panel--muted">
        <h2>Hiring tracks on file</h2>
        <ul className="tag-list">
          {employer.hiringTracks.map((track) => (
            <li key={track} className="tag tag--quiet">
              {track}
            </li>
          ))}
        </ul>
        <p className="muted-text">Employer id {employer.employerId}. Last updated {new Date(employer.updatedAt).toLocaleString()}.</p>
      </section>
    </div>
  );
}
