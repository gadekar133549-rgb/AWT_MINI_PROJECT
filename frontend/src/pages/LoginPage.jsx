import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, MapPin, Split, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-icon">
            <Compass size={22} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.25rem' }}>RouteWise</div>
            <div style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>
              Plan Smarter. Travel Further.
            </div>
          </div>
        </div>

        <div>
          <h1 style={{ color: '#fff', fontSize: '2.35rem', lineHeight: 1.15, marginBottom: 16 }}>
            Every destination, schedule, expense, and checklist in one place.
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '1rem', maxWidth: 480, marginBottom: 28 }}>
            Collaborate with friends, map multi-stop routes, build day-by-day timelines, and
            settle group expenses without spreadsheets.
          </p>

          <div className="list-stack" style={{ maxWidth: 440 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#e2e8f0' }}>
              <MapPin size={18} color="#5eead4" />
              <span>Interactive React Leaflet destination maps</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#e2e8f0' }}>
              <Split size={18} color="#5eead4" />
              <span>Exact INR & multi-currency expense splitting</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#e2e8f0' }}>
              <Users size={18} color="#5eead4" />
              <span>Role-based collaborative trip workspaces</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
          RouteWise Travel Workspace
        </div>
      </section>

      <section className="auth-card-wrap">
        <div className="auth-card">
          <h2 style={{ fontSize: '1.5rem', marginBottom: 6 }}>Welcome back</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 22 }}>
            Sign in to access your trips and itineraries.
          </p>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-field">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <p className="muted" style={{ marginTop: 20, marginBottom: 0, fontSize: '0.9rem' }}>
            New to RouteWise?{' '}
            <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
