import { NavLink, Route, Routes, Link } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import LearnerDetail from './pages/LearnerDetail.jsx';
import Settings from './pages/Settings.jsx';

// Sprint 5: client side routing. The three employer views are routes inside a
// single page application, so a profile link never triggers a full page load.
export default function App() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header__inner">
          <Link to="/" className="brand">
            <span className="brand__mark">S</span>
            <span className="brand__text">
              <strong>Sprints Talent Showcase</strong>
              <small>Employer partner portal</small>
            </span>
          </Link>
          <nav className="site-nav" aria-label="Main">
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'is-active' : '')}>
              Dashboard
            </NavLink>
            <NavLink to="/settings" className={({ isActive }) => (isActive ? 'is-active' : '')}>
              Employer settings
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="site-main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/learners/:learnerId" element={<LearnerDetail />} />
          <Route path="/settings" element={<Settings />} />
          <Route
            path="*"
            element={
              <section className="panel">
                <h1>Page not found</h1>
                <p>That address does not match a dashboard view.</p>
                <Link to="/">Back to the dashboard</Link>
              </section>
            }
          />
        </Routes>
      </main>

      <footer className="site-footer">
        <p>Sprints Talent Showcase, internal capstone build. Learner records are the verified cohort export.</p>
      </footer>
    </div>
  );
}
