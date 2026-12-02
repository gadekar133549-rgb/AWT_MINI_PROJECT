import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_CURRENCIES, getInitials } from '../utils/formatters';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [homeCurrency, setHomeCurrency] = useState(user?.homeCurrency || 'INR');
  const [bio, setBio] = useState(user?.bio || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setSaving(true);
    try {
      const payload = { name, homeCurrency, bio };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      await updateProfile(payload);
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile Settings</h1>
          <p className="page-subtitle">Manage your personal details, currency preference, and password.</p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: 680 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
          <div className="avatar-circle" style={{ width: 52, height: 52, fontSize: '1.1rem' }}>
            {getInitials(user?.name)}
          </div>
          <div>
            <h3 style={{ marginBottom: 2 }}>{user?.name}</h3>
            <span className="muted" style={{ fontSize: '0.9rem' }}>{user?.email}</span>
          </div>
        </div>

        <form className="form-stack" onSubmit={handleSubmit}>
          {message && <div className="alert alert-success">{message}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Full Name</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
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

            <div className="form-field full">
              <label className="form-label">Travel Bio</label>
              <textarea
                className="textarea"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Favorite destinations, travel pace, or dietary preferences…"
              />
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '6px 0' }} />
          <h4 style={{ fontSize: '0.95rem' }}>Change Password (Optional)</h4>

          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Current Password</label>
              <input
                type="password"
                className="input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required if setting a new password"
              />
            </div>
            <div className="form-field">
              <label className="form-label">New Password</label>
              <input
                type="password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
