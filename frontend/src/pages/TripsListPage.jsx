import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Calendar,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import TripFormModal from '../components/TripFormModal';
import { TRIP_STATUSES, formatCurrency, formatDate } from '../utils/formatters';

export default function TripsListPage() {
  const { user } = useAuth();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState(null);
  const [error, setError] = useState('');

  const loadTrips = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/trips', {
        params: {
          status: statusFilter,
          search: search.trim() || undefined,
        },
      });
      setTrips(res.data.trips || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load trips.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const handleSaveTrip = async (payload) => {
    if (editingTrip) {
      await api.put(`/trips/${editingTrip._id}`, payload);
    } else {
      await api.post('/trips', payload);
    }
    setEditingTrip(null);
    await loadTrips();
  };

  const handleArchive = async (tripId) => {
    await api.patch(`/trips/${tripId}/archive`);
    await loadTrips();
  };

  const handleDelete = async (trip) => {
    if (!window.confirm(`Delete "${trip.name}" and all its expenses?`)) return;
    await api.delete(`/trips/${trip._id}`);
    await loadTrips();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Trips</h1>
          <p className="page-subtitle">
            Organize upcoming adventures, collaborate with friends, and archive completed trips.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingTrip(null);
            setModalOpen(true);
          }}
        >
          <Plus size={17} />
          New Trip
        </button>
      </div>

      <div
        className="card"
        style={{
          marginBottom: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {['all', ...TRIP_STATUSES].map((status) => (
            <button
              key={status}
              type="button"
              className={`btn btn-sm ${
                statusFilter === status ? 'btn-primary' : 'btn-secondary'
              }`}
              onClick={() => setStatusFilter(status)}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 240 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 11,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-soft)',
            }}
          />
          <input
            className="input"
            style={{ paddingLeft: 34 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search trip or destination…"
          />
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {loading ? (
        <p className="muted">Loading trips…</p>
      ) : trips.length === 0 ? (
        <div className="empty-state">
          No trips match this filter. Click <strong>New Trip</strong> to plan your next journey!
        </div>
      ) : (
        <div className="grid-3">
          {trips.map((trip) => {
            const canEdit = trip.currentUserRole === 'owner' || trip.currentUserRole === 'editor';
            const isOwner = trip.currentUserRole === 'owner';
            const spent = trip.spentByCurrency?.[trip.currency] || 0;

            return (
              <div
                key={trip._id}
                className="card"
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span className={`badge badge-${trip.status}`}>{trip.status}</span>
                  <span className="badge badge-neutral">{trip.currentUserRole}</span>
                </div>

                <div>
                  <Link
                    to={`/trips/${trip._id}`}
                    style={{ fontSize: '1.15rem', fontWeight: 700, display: 'block' }}
                  >
                    {trip.name}
                  </Link>
                  {trip.startingLocation && (
                    <div className="muted" style={{ fontSize: '0.84rem', marginTop: 3 }}>
                      From {trip.startingLocation}
                    </div>
                  )}
                </div>

                {trip.description && (
                  <p
                    className="muted"
                    style={{
                      margin: 0,
                      fontSize: '0.88rem',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {trip.description}
                  </p>
                )}

                <div className="list-stack" style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Calendar size={15} />
                    <span>
                      {formatDate(trip.departureDate)} — {formatDate(trip.returnDate)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <MapPin size={15} />
                    <span>{trip.destinations?.length || 0} destinations</span>
                    <span>•</span>
                    <Users size={15} />
                    <span>{trip.travellers?.length || 0} travellers</span>
                  </div>
                </div>

                <div
                  style={{
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.86rem',
                  }}
                >
                  <div>
                    <span className="muted">Spent: </span>
                    <strong>{formatCurrency(spent, trip.currency)}</strong>
                    {trip.estimatedBudget > 0 && (
                      <span className="muted">
                        {' '}
                        / {formatCurrency(trip.estimatedBudget, trip.currency)}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                  <Link
                    to={`/trips/${trip._id}`}
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                  >
                    Open Workspace
                  </Link>
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        title="Edit trip"
                        onClick={() => {
                          setEditingTrip(trip);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        title={trip.status === 'archived' ? 'Unarchive' : 'Archive'}
                        onClick={() => handleArchive(trip._id)}
                      >
                        <Archive size={14} />
                      </button>
                    </>
                  )}
                  {isOwner && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      title="Delete trip"
                      onClick={() => handleDelete(trip)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <TripFormModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingTrip(null);
          }}
          onSubmit={handleSaveTrip}
          initialTrip={editingTrip}
          defaultCurrency={user?.homeCurrency || 'INR'}
        />
      )}
    </div>
  );
}
