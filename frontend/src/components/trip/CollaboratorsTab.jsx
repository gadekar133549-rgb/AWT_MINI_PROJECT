import { useState } from 'react';
import { Shield, Trash2, UserPlus, Users } from 'lucide-react';
import api from '../../api/client';

export default function CollaboratorsTab({ trip, isOwner, canEdit, onTripUpdated }) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('contributor');
  const [travellerName, setTravellerName] = useState('');
  const [travellerEmail, setTravellerEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleInvite = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const res = await api.post(`/trips/${trip._id}/collaborators`, {
        email: inviteEmail,
        role: inviteRole,
      });
      onTripUpdated(res.data.trip);
      setInviteEmail('');
      setSuccess('Collaborator added to trip.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to invite user.');
    }
  };

  const handleRoleChange = async (userId, role) => {
    setError('');
    try {
      const res = await api.patch(`/trips/${trip._id}/collaborators/${userId}`, { role });
      onTripUpdated(res.data.trip);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update role.');
    }
  };

  const handleRemoveCollaborator = async (userId) => {
    if (!window.confirm('Remove this collaborator from the trip?')) return;
    const res = await api.delete(`/trips/${trip._id}/collaborators/${userId}`);
    onTripUpdated(res.data.trip);
  };

  const handleAddTraveller = async (e) => {
    e.preventDefault();
    if (!travellerName.trim()) return;
    setError('');
    try {
      const res = await api.post(`/trips/${trip._id}/travellers`, {
        name: travellerName,
        email: travellerEmail,
      });
      onTripUpdated(res.data.trip);
      setTravellerName('');
      setTravellerEmail('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add traveller.');
    }
  };

  const handleRemoveTraveller = async (travellerId) => {
    setError('');
    try {
      const res = await api.delete(`/trips/${trip._id}/travellers/${travellerId}`);
      onTripUpdated(res.data.trip);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to remove traveller.');
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Registered Collaborators</h3>
          <Shield size={18} color="#0d9488" />
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}
        {success && (
          <div className="alert alert-success" style={{ marginBottom: 12 }}>
            {success}
          </div>
        )}

        <div className="list-stack" style={{ marginBottom: 18 }}>
          {(trip.collaborators || []).map((collab) => {
            const member = collab.user || {};
            const memberId = member._id || collab.user;
            const isTripOwner = collab.role === 'owner';

            return (
              <div key={memberId} className="list-row">
                <div>
                  <div style={{ fontWeight: 600 }}>{member.name || 'User'}</div>
                  <div className="muted" style={{ fontSize: '0.82rem' }}>
                    {member.email}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {isOwner && !isTripOwner ? (
                    <>
                      <select
                        className="select"
                        style={{ width: 'auto', padding: '5px 8px', fontSize: '0.84rem' }}
                        value={collab.role}
                        onChange={(e) => handleRoleChange(memberId, e.target.value)}
                      >
                        <option value="editor">Editor</option>
                        <option value="contributor">Contributor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleRemoveCollaborator(memberId)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  ) : (
                    <span className="badge badge-upcoming">{collab.role}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {isOwner ? (
          <form className="form-stack" onSubmit={handleInvite}>
            <h4 style={{ fontSize: '0.92rem' }}>Invite Registered User</h4>
            <div className="form-grid">
              <div className="form-field">
                <input
                  type="email"
                  className="input"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="friend@example.com"
                  required
                />
              </div>
              <div className="form-field">
                <select
                  className="select"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  <option value="editor">Editor (Edit trip & destinations)</option>
                  <option value="contributor">Contributor (Itinerary, expenses & packing)</option>
                  <option value="viewer">Viewer (Read-only)</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              <UserPlus size={14} />
              Invite Collaborator
            </button>
          </form>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
            Only the trip owner can invite or remove collaborators and change roles.
          </p>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Expense Travellers ({trip.travellers?.length || 0})</h3>
          <Users size={18} color="#0284c7" />
        </div>
        <p className="muted" style={{ marginTop: 0, fontSize: '0.86rem' }}>
          Include everyone sharing costs on this trip—even friends without a RouteWise login.
        </p>

        <div className="list-stack" style={{ marginBottom: 18 }}>
          {(trip.travellers || []).map((traveller) => (
            <div key={traveller._id} className="list-row">
              <div>
                <div style={{ fontWeight: 600 }}>{traveller.name}</div>
                {traveller.email && (
                  <div className="muted" style={{ fontSize: '0.82rem' }}>
                    {traveller.email}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {traveller.user && <span className="badge badge-planning">Registered</span>}
                {isOwner && !traveller.user && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleRemoveTraveller(traveller._id)}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {canEdit && (
          <form className="form-stack" onSubmit={handleAddTraveller}>
            <h4 style={{ fontSize: '0.92rem' }}>Add Traveller</h4>
            <div className="form-grid">
              <div className="form-field">
                <input
                  className="input"
                  value={travellerName}
                  onChange={(e) => setTravellerName(e.target.value)}
                  placeholder="Traveller name"
                  required
                />
              </div>
              <div className="form-field">
                <input
                  type="email"
                  className="input"
                  value={travellerEmail}
                  onChange={(e) => setTravellerEmail(e.target.value)}
                  placeholder="Email (optional)"
                />
              </div>
            </div>
            <button type="submit" className="btn btn-secondary btn-sm">
              <UserPlus size={14} />
              Add Traveller
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
