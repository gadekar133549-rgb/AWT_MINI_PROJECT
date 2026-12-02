import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import api from '../../api/client';
import { ACTIVITY_CATEGORIES, formatCurrency } from '../../utils/formatters';

const emptyActivity = {
  dayNumber: 1,
  title: '',
  description: '',
  location: '',
  startTime: '09:00',
  endTime: '11:00',
  estimatedCost: '',
  category: 'Sightseeing',
};

export default function ItineraryTab({ trip, canContribute, onTripUpdated }) {
  const [form, setForm] = useState(emptyActivity);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const groupedByDay = useMemo(() => {
    const groups = new Map();
    const sorted = [...(trip.itinerary || [])].sort((a, b) => {
      if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
      if ((a.order ?? 0) !== (b.order ?? 0)) return (a.order ?? 0) - (b.order ?? 0);
      return (a.startTime || '').localeCompare(b.startTime || '');
    });

    sorted.forEach((item) => {
      if (!groups.has(item.dayNumber)) groups.set(item.dayNumber, []);
      groups.get(item.dayNumber).push(item);
    });

    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [trip.itinerary]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        dayNumber: Number(form.dayNumber) || 1,
        estimatedCost: Number(form.estimatedCost) || 0,
      };

      const res = editingId
        ? await api.put(`/trips/${trip._id}/itinerary/${editingId}`, payload)
        : await api.post(`/trips/${trip._id}/itinerary`, payload);

      onTripUpdated(res.data.trip);
      setForm({ ...emptyActivity, dayNumber: payload.dayNumber });
      setEditingId(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save activity.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (dayNumber, items, index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const res = await api.put(`/trips/${trip._id}/itinerary/reorder`, {
      dayNumber,
      orderedIds: reordered.map((item) => item._id),
    });
    onTripUpdated(res.data.trip);
  };

  const handleDelete = async (itemId) => {
    if (!window.confirm('Delete this activity?')) return;
    const res = await api.delete(`/trips/${trip._id}/itinerary/${itemId}`);
    onTripUpdated(res.data.trip);
  };

  const startEdit = (item) => {
    setEditingId(item._id);
    setForm({
      dayNumber: item.dayNumber,
      title: item.title || '',
      description: item.description || '',
      location: item.location || '',
      startTime: item.startTime || '09:00',
      endTime: item.endTime || '10:00',
      estimatedCost: item.estimatedCost ?? '',
      category: item.category || 'Sightseeing',
    });
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="list-stack" style={{ gap: 18 }}>
        {groupedByDay.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              No daily activities scheduled yet. Add your first activity to build a chronological
              timeline.
            </div>
          </div>
        ) : (
          groupedByDay.map(([dayNumber, items]) => (
            <div key={dayNumber} className="card">
              <div className="card-header">
                <h3 className="card-title">Day {dayNumber}</h3>
                <span className="badge badge-neutral">{items.length} activities</span>
              </div>

              <div className="timeline">
                {items.map((item, idx) => (
                  <div key={item._id} className="timeline-item">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong>{item.title}</strong>
                          <span className="badge badge-neutral">{item.category}</span>
                        </div>
                        <div
                          className="muted"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            flexWrap: 'wrap',
                            fontSize: '0.82rem',
                            marginTop: 5,
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={13} />
                            {item.startTime} – {item.endTime}
                          </span>
                          {item.location && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <MapPin size={13} />
                              {item.location}
                            </span>
                          )}
                          {item.estimatedCost > 0 && (
                            <span style={{ color: 'var(--primary)', fontWeight: 600 }}>
                              Est. {formatCurrency(item.estimatedCost, trip.currency)}
                            </span>
                          )}
                        </div>
                        {item.description && (
                          <p style={{ margin: '7px 0 0', fontSize: '0.88rem' }}>
                            {item.description}
                          </p>
                        )}
                      </div>

                      {canContribute && (
                        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title="Move up"
                            disabled={idx === 0}
                            onClick={() => handleMove(dayNumber, items, idx, -1)}
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title="Move down"
                            disabled={idx === items.length - 1}
                            onClick={() => handleMove(dayNumber, items, idx, 1)}
                          >
                            <ArrowDown size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            title="Edit"
                            onClick={() => startEdit(item)}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            title="Delete"
                            onClick={() => handleDelete(item._id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {canContribute ? (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{editingId ? 'Edit Activity' : 'Add Itinerary Activity'}</h3>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Trip Day *</label>
                <input
                  type="number"
                  min="1"
                  className="input"
                  value={form.dayNumber}
                  onChange={(e) => setForm({ ...form, dayNumber: e.target.value })}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label">Category</label>
                <select
                  className="select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {ACTIVITY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field full">
                <label className="form-label">Activity Name *</label>
                <input
                  className="input"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. City Palace Morning Tour"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label">Start Time</label>
                <input
                  type="time"
                  className="input"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label">End Time</label>
                <input
                  type="time"
                  className="input"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Location</label>
                <input
                  className="input"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Old City, Jaipur"
                />
              </div>

              <div className="form-field">
                <label className="form-label">Estimated Cost ({trip.currency})</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="input"
                  value={form.estimatedCost}
                  onChange={(e) => setForm({ ...form, estimatedCost: e.target.value })}
                  placeholder="1200"
                />
              </div>

              <div className="form-field full">
                <label className="form-label">Description</label>
                <textarea
                  className="textarea"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Tickets, meetup notes, or reservation info…"
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setForm(emptyActivity);
                  }}
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Plus size={15} />
                {saving ? 'Saving…' : editingId ? 'Update Activity' : 'Add Activity'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            Viewer role has read-only itinerary access.
          </p>
        </div>
      )}
    </div>
  );
}
