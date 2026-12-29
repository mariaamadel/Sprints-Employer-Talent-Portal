import { useRef } from 'react';

// Sprint 5: uncontrolled form. The inputs keep their own DOM state and are read
// through refs on submit, which avoids a re-render per keystroke.
export default function SearchForm({ tracks, availabilityOptions, onSearch, busy }) {
  const skillsRef = useRef(null);
  const trackRef = useRef(null);
  const availabilityRef = useRef(null);
  const minScoreRef = useRef(null);
  const sortRef = useRef(null);
  const searchRef = useRef(null);

  function handleSubmit(event) {
    event.preventDefault();
    onSearch({
      skills: skillsRef.current.value.trim(),
      track: trackRef.current.value,
      availability: availabilityRef.current.value,
      minScore: minScoreRef.current.value,
      sort: sortRef.current.value,
      q: searchRef.current.value.trim(),
      page: 1,
    });
  }

  function handleReset() {
    if (skillsRef.current) skillsRef.current.value = '';
    if (trackRef.current) trackRef.current.value = '';
    if (availabilityRef.current) availabilityRef.current.value = '';
    if (minScoreRef.current) minScoreRef.current.value = '';
    if (sortRef.current) sortRef.current.value = 'relevance';
    if (searchRef.current) searchRef.current.value = '';
    onSearch({ skills: '', track: '', availability: '', minScore: '', sort: 'relevance', q: '', page: 1 });
  }

  return (
    <form className="search-form" onSubmit={handleSubmit} noValidate>
      <div className="field field--wide">
        <label htmlFor="skills">Required skills</label>
        <input
          id="skills"
          ref={skillsRef}
          type="text"
          name="skills"
          placeholder="React, Node.js, MongoDB"
          autoComplete="off"
        />
        <p className="field__hint">Comma separated. Every skill listed must be present.</p>
      </div>

      <div className="field">
        <label htmlFor="track">Track</label>
        <select id="track" ref={trackRef} name="track" defaultValue="">
          <option value="">All tracks</option>
          {tracks.map((track) => (
            <option key={track.track} value={track.track}>
              {track.track} ({track.count})
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="availability">Availability</label>
        <select id="availability" ref={availabilityRef} name="availability" defaultValue="">
          <option value="">Any availability</option>
          {availabilityOptions.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label} ({option.count})
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="minScore">Minimum grader score</label>
        <input id="minScore" ref={minScoreRef} type="number" name="minScore" min="0" max="100" step="1" placeholder="0" />
      </div>

      <div className="field">
        <label htmlFor="sort">Sort by</label>
        <select id="sort" ref={sortRef} name="sort" defaultValue="relevance">
          <option value="relevance">Skill match</option>
          <option value="score">Grader score</option>
          <option value="completion">Sprint completion</option>
          <option value="name">Name</option>
        </select>
      </div>

      <div className="field field--wide">
        <label htmlFor="q">Name or keyword</label>
        <input id="q" ref={searchRef} type="search" name="q" placeholder="Search the cohort" autoComplete="off" />
      </div>

      <div className="search-form__actions">
        <button type="submit" className="button" disabled={busy}>
          {busy ? 'Searching' : 'Search talent'}
        </button>
        <button type="button" className="button button--ghost" onClick={handleReset} disabled={busy}>
          Clear
        </button>
      </div>
    </form>
  );
}
