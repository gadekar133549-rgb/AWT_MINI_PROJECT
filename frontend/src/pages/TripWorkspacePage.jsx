import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Calendar,
  CheckSquare,
  ListChecks,
  MapPin,
  Pencil,
  Receipt,
  Trash2,
  Users,
} from 'lucide-react';
import api from '../api/client';
import TripFormModal from '../components/TripFormModal';
import DestinationsTab from '../components/trip/DestinationsTab';
import ItineraryTab from '../components/trip/ItineraryTab';
import ExpensesTab from '../components/trip/ExpensesTab';
import PackingTab from '../components/trip/PackingTab';
import CollaboratorsTab from '../components/trip/CollaboratorsTab';
import { formatCurrency, formatDate } from '../utils/formatters';

const WORKSPACE_TABS = [
  { id: 'destinations', label: 'Destinations & Map', icon: MapPin },
  { id: 'itinerary', label: 'Itinerary', icon: Calendar },
  { id: 'expenses', label: 'Expenses & Splits', icon: Receipt },
  { id: 'packing', label: 'Packing Checklist', icon: CheckSquare },
  { id: 'collaborators', label: 'Collaborators & Travellers', icon: Users },
];

export default function TripWorkspacePage() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [activeTab, setActiveTab] = useState('destinations');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  const loadTrip = useCallback(async () => {
    try {
      setError('');
      const res = await api.get(`/trips/${tripId}`);
      setTrip(res.data.trip);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load trip workspace.');
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadTrip();
  }, [loadTrip]);

  if (loading) {
    return <p className="muted">Loading trip workspace…</p>;
  }

  if (error || !trip) {
    return (
      <div className="card">
        <div className="alert alert-error" style={{ marginBottom: 14 }}>
          {error || 'Trip not found.'}
        </div>
        <Link to="/trips" className="btn btn-secondary">
          <ArrowLeft size={16} />
          Back to Trips
        </Link>
      </div>
    );
  }

  const role = trip.currentUserRole;
  const isOwner = role === 'owner';
  const canEdit = role === 'owner' || role === 'editor';
  const canContribute = role === 'owner' || role === 'editor' || role === 'contributor';

  const handleUpdateTrip = async (payload) => {
    const res = await api.put(`/trips/${trip._id}`, payload);
    setTrip(res.data.trip);
  };

  const handleArchive = async () => {
    const res = await api.patch(`/trips/${trip._id}/archive`);
    setTrip(res.data.trip);
  };

  const handleDelete = async () => {
    if (!window.confirm(`Permanently delete "${trip.name}" and all its expenses?`)) return;
    await api.delete(`/trips/${trip._id}`);
    navigate('/trips');
  };

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link to="/trips" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          Back to My Trips
        </Link>
      </div>

      <div className="card" style={{ marginBottom: 22 }}>
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 className="page-title">{trip.name}</h1>
              <span className={`badge badge-${trip.status}`}>{trip.status}</span>
              <span className="badge badge-neutral">Role: {role}</span>
            </div>
            {trip.description && (
              <p className="page-subtitle" style={{ maxWidth: 720 }}>
                {trip.description}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {canEdit && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditOpen(true)}
                >
                  <Pencil size={14} />
                  Edit Trip
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleArchive}
                >
                  <Archive size={14} />
                  {trip.status === 'archived' ? 'Unarchive' : 'Archive'}
                </button>
              </>
            )}
            {isOwner && (
              <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>
                <Trash2 size={14} />
                Delete
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 20,
            flexWrap: 'wrap',
            fontSize: '0.88rem',
            color: 'var(--text-muted)',
            paddingTop: 10,
            borderTop: '1px solid var(--border)',
          }}
        >
          <span>
            <strong>Dates:</strong> {formatDate(trip.departureDate)} — {formatDate(trip.returnDate)}
          </span>
          {trip.startingLocation && (
            <span>
              <strong>From:</strong> {trip.startingLocation}
            </span>
          )}
          <span>
            <strong>Budget:</strong> {formatCurrency(trip.estimatedBudget || 0, trip.currency)}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <ListChecks size={15} />
            {trip.itinerary?.length || 0} activities • {trip.destinations?.length || 0}{' '}
            destinations
          </span>
        </div>
      </div>

      <div className="tabs">
        {WORKSPACE_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'destinations' && (
        <DestinationsTab trip={trip} canEdit={canEdit} onTripUpdated={setTrip} />
      )}
      {activeTab === 'itinerary' && (
        <ItineraryTab trip={trip} canContribute={canContribute} onTripUpdated={setTrip} />
      )}
      {activeTab === 'expenses' && (
        <ExpensesTab trip={trip} canContribute={canContribute} />
      )}
      {activeTab === 'packing' && (
        <PackingTab
          trip={trip}
          canContribute={canContribute}
          canEdit={canEdit}
          onTripUpdated={setTrip}
        />
      )}
      {activeTab === 'collaborators' && (
        <CollaboratorsTab
          trip={trip}
          isOwner={isOwner}
          canEdit={canEdit}
          onTripUpdated={setTrip}
        />
      )}

      {editOpen && (
        <TripFormModal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          onSubmit={handleUpdateTrip}
          initialTrip={trip}
        />
      )}
    </div>
  );
}
