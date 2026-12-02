import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_CURRENCIES } from '../utils/formatters';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [homeCurrency, setHomeCurrency] = useState('INR');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      await register({ name, email, password, homeCurrency });
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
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
            Start planning smarter group and solo journeys today.
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '1rem', maxWidth: 460 }}>
            Create your free account to build daily itineraries, track trip budgets in INR or
            any currency, and coordinate effortlessly with co-travellers.
          </p>
        </div>

        <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
          RouteWise Travel Workspace
        </div>
      </section>

      <section className="auth-card-wrap">
        <div className="auth-card">
          <h2 style={{ fontSize: '1.5rem', marginBottom: 6 }}>Create your account</h2>
          <p className="muted" style={{ marginTop: 0, marginBottom: 22 }}>
            Get started with RouteWise in under a minute.
          </p>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-field">
              <label className="form-label">Full Name</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Password (min 8 characters)</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Default Currency</label>
              <select
                className="select"
                value={homeCurrency}
                onChange={(e) => setHomeCurrency(e.target.value)}
              >
                {SUPPORTED_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating account…' : 'Create Account'}
            </button>
          </form>

          <p className="muted" style={{ marginTop: 20, marginBottom: 0, fontSize: '0.9rem' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
